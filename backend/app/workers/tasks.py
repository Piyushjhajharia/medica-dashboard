# celery tasks - runs in worker process, separate from api
# uses sync sqlalchemy since celery doesn't support async

import os
import json
from datetime import datetime
from pathlib import Path

from celery import Task
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session

from app.workers.celery_app import celery_app
from app.models.models import Media, ProcessingStatus
from app.core.config import settings
import os
os.environ["DATABASE_URL"] = settings.DATABASE_URL.replace("+asyncpg", "+psycopg2")
from app.core.logging import get_logger

logger = get_logger(__name__)

# Synchronous DB engine for Celery (uses psycopg2, not asyncpg)
SYNC_DB_URL = settings.DATABASE_URL.replace("+asyncpg", "+psycopg2")
sync_engine = create_engine(SYNC_DB_URL, pool_pre_ping=True)
SyncSession = sessionmaker(bind=sync_engine)


def get_sync_db() -> Session:
    return SyncSession()


def generate_thumbnail(file_path: str, media_type: str) -> str | None:

# generates 200x200 thumbnail for images, video is placeholder for now

    try:
        if media_type == "image":
            from PIL import Image
            img = Image.open(file_path)

            # Convert RGBA to RGB for JPEG compatibility
            if img.mode in ("RGBA", "P"):
                img = img.convert("RGB")

            # Thumbnail: max 200x200, maintains aspect ratio
            img.thumbnail((200, 200))

            thumb_dir = Path(settings.MEDIA_STORAGE_PATH) / "thumbnails"
            thumb_dir.mkdir(parents=True, exist_ok=True)

            original_name = Path(file_path).stem
            thumb_path = thumb_dir / f"{original_name}_thumb.jpg"
            img.save(str(thumb_path), "JPEG", quality=85)

            logger.info("Thumbnail generated", path=str(thumb_path))
            return str(thumb_path)

        elif media_type == "video":
            # Simulated: in production use ffmpeg to extract frame 0
            logger.info("Video thumbnail generation simulated (ffmpeg needed in prod)")
            return None

    except Exception as e:
        logger.error("Thumbnail generation failed", error=str(e), file_path=file_path)
        return None


def extract_metadata(file_path: str, media_type: str) -> dict:
    # pulls width/height for images, file stats for both
    metadata = {}
    try:
        if media_type == "image":
            from PIL import Image
            with Image.open(file_path) as img:
                metadata = {
                    "width": img.width,
                    "height": img.height,
                    "format": img.format,
                    "mode": img.mode,
                }
        elif media_type == "video":
            # Simulated metadata — in production use ffprobe
            metadata = {
                "duration_seconds": "unknown",
                "format": Path(file_path).suffix.lstrip("."),
                "note": "Full metadata extraction requires ffprobe",
            }

        file_stats = os.stat(file_path)
        metadata["file_size_bytes"] = file_stats.st_size
        metadata["last_modified"] = datetime.fromtimestamp(file_stats.st_mtime).isoformat()

    except Exception as e:
        logger.error("Metadata extraction failed", error=str(e))
        metadata["error"] = str(e)

    return metadata


@celery_app.task(
    bind=True,
    name="process_media",
    max_retries=3,
    default_retry_delay=30,
    autoretry_for=(Exception,),
)
def process_media_task(self: Task, media_id: str):
   # main processing task - thumbnail + metadata, updates status throughout
    logger.info("Processing media task started", media_id=media_id, task_id=self.request.id)

    db = get_sync_db()
    try:
        # Fetch media record
        media = db.query(Media).filter(Media.id == media_id).first()
        if not media:
            logger.error("Media record not found", media_id=media_id)
            return {"status": "failed", "reason": "Media not found"}

        # processing first so frontend knows we started
        media.status = ProcessingStatus.PROCESSING
        db.commit()
        logger.info("Media status → PROCESSING", media_id=media_id)

        # Generating thumbnail
        thumbnail_path = generate_thumbnail(media.file_path, media.media_type.value)

        # Metadata Extraction
        extracted_metadata = extract_metadata(media.file_path, media.media_type.value)

        # Marking as Completed
        media.status = ProcessingStatus.COMPLETED
        media.thumbnail_path = thumbnail_path
        media.extracted_metadata = extracted_metadata
        media.processing_error = None
        media.processed_at = datetime.utcnow()
        db.commit()

        logger.info(
            "Media processing completed",
            media_id=media_id,
            has_thumbnail=bool(thumbnail_path),
            metadata_keys=list(extracted_metadata.keys()),
        )
        return {"status": "completed", "media_id": media_id}

    except Exception as exc:
        # Mark as FAILED 
        try:
            media = db.query(Media).filter(Media.id == media_id).first()
            if media:
                media.status = ProcessingStatus.FAILED
                media.processing_error = str(exc)
                db.commit()
        except Exception as db_err:
            logger.error("Failed to update media status on error", db_error=str(db_err))

        logger.error("Media processing task failed", media_id=media_id, error=str(exc))
        raise self.retry(exc=exc)

    finally:
        db.close()
