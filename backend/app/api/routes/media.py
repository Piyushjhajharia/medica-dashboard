import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.models.models import User, Media
from app.schemas.schemas import MediaResponse
from app.services import media_service
from app.core.dependencies import require_doctor, check_patient_access
from app.services.patient_service import get_patient

router = APIRouter(prefix="/patients/{patient_id}/media", tags=["Media"])


@router.post("/", response_model=MediaResponse, status_code=201)
async def upload_media(
    patient_id: uuid.UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
   # upload files, processing will run in background via celery
    patient = await get_patient(db, patient_id)
    check_patient_access(patient, current_user)
    # TODO: file size limit check here
    return await media_service.upload_media(db, patient_id, file)


@router.get("/", response_model=list[MediaResponse])
async def list_media(
    patient_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    #listing all patients with current processing state
    patient = await get_patient(db, patient_id)
    check_patient_access(patient, current_user)
    return await media_service.get_media_by_patient(db, patient_id)


@router.get("/{media_id}/status", response_model=MediaResponse)
async def get_media_status(
    patient_id: uuid.UUID,
    media_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    
    patient = await get_patient(db, patient_id)
    check_patient_access(patient, current_user)

    result = await db.execute(
        select(Media).where(Media.id == media_id, Media.patient_id == patient_id)
    )
    media = result.scalar_one_or_none()
    if not media:
        raise HTTPException(status_code=404, detail="Media not found")
    return media


@router.get("/{media_id}/file")
async def get_media_file(
    patient_id: uuid.UUID,
    media_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    #showing actual file to the client
    result = await db.execute(
        select(Media).where(Media.id == media_id, Media.patient_id == patient_id)
    )
    media = result.scalar_one_or_none()
    if not media:
        raise HTTPException(status_code=404, detail="Media not found")

    file_path = Path(media.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found on disk")

    return FileResponse(
        path=str(file_path),
        media_type=media.mime_type or "application/octet-stream",
        filename=media.original_filename,
    )


@router.get("/{media_id}/thumbnail")
async def serve_thumbnail(
    patient_id: uuid.UUID,
    media_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    #showing generated image thumbnail
    result = await db.execute(
        select(Media).where(Media.id == media_id, Media.patient_id == patient_id)
    )
    media = result.scalar_one_or_none()
    if not media or not media.thumbnail_path:
        raise HTTPException(status_code=404, detail="Thumbnail not available yet")

    thumb_path = Path(media.thumbnail_path)
    if not thumb_path.exists():
        raise HTTPException(status_code=404, detail="Thumbnail file not found")

    return FileResponse(path=str(thumb_path), media_type="image/jpeg")
