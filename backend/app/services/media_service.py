# handles file upload, validation, disk storage and celery task dispatch
import os
import uuid
import magic
from pathlib import Path
from datetime import datetime

from fastapi import UploadFile, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.models import Media, Patient, MediaType, ProcessingStatus
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp", "image/dicom"}
ALLOWED_VIDEO_TYPES = {"video/mp4", "video/mpeg", "video/quicktime", "video/x-msvideo"}
ALLOWED_MIME_TYPES = ALLOWED_IMAGE_TYPES | ALLOWED_VIDEO_TYPES


def get_media_type(mime_type: str) -> MediaType:
    if mime_type in ALLOWED_IMAGE_TYPES:
        return MediaType.IMAGE
    if mime_type in ALLOWED_VIDEO_TYPES:
        return MediaType.VIDEO
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Unsupported file type: {mime_type}",
    )


async def upload_media(
    db: AsyncSession,
    patient_id: uuid.UUID,
    file: UploadFile,
) -> Media:
    # save file, create db record, fire celery task — return immediately
    # Validate patient exists
    result = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Read file content
    content = await file.read()
    file_size = len(content)

    # Validate file size
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if file_size > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large. Max size: {settings.MAX_UPLOAD_SIZE_MB}MB",
        )

    # Validate MIME type using python-magic (reads file bytes, not extension)
    mime_type = magic.from_buffer(content, mime=True)
    if mime_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File type not allowed: {mime_type}",
        )

    media_type = get_media_type(mime_type)

    # Generate unique filename to prevent collisions
    ext = Path(file.filename).suffix
    stored_filename = f"{uuid.uuid4()}{ext}"
    patient_dir = Path(settings.MEDIA_STORAGE_PATH) / str(patient_id)
    patient_dir.mkdir(parents=True, exist_ok=True)
    file_path = patient_dir / stored_filename

    # Write to disk
    with open(file_path, "wb") as f:
        f.write(content)

    logger.info(
        "Media file saved",
        filename=stored_filename,
        patient_id=str(patient_id),
        size_bytes=file_size,
        mime_type=mime_type,
    )

    # Create DB record with PENDING status
    media = Media(
        patient_id=patient_id,
        original_filename=file.filename,
        stored_filename=stored_filename,
        file_path=str(file_path),
        media_type=media_type,
        mime_type=mime_type,
        file_size_bytes=file_size,
        status=ProcessingStatus.PENDING,
    )
    db.add(media)
    await db.commit()
    await db.refresh(media)

    # kick off background processing via celery
    # Import here to avoid circular dependency
    from app.workers.tasks import process_media_task

    task = process_media_task.delay(str(media.id))
    media.celery_task_id = task.id
    await db.commit()

    logger.info("Media processing job dispatched", media_id=str(media.id), task_id=task.id)
    return media


async def get_media_by_patient(db: AsyncSession, patient_id: uuid.UUID):
    result = await db.execute(select(Media).where(Media.patient_id == patient_id))
    return result.scalars().all()
