from uuid import UUID
from typing import Optional, List
from datetime import datetime

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.models import User, UserRole
from app.schemas.schemas import (
    PatientCreate, PatientUpdate, PatientResponse,
    PatientListResponse, PaginatedPatients
)
from app.services import patient_service
from app.core.dependencies import require_doctor, require_doctor_only, require_admin, check_patient_access

router = APIRouter(prefix="/patients", tags=["Patients"])


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
async def create_patient(
    data: PatientCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor_only),  # only doctors can create
):
    return await patient_service.create_patient(db, data, current_user)


@router.get("", response_model=PaginatedPatients)
async def search_patients(
    query: Optional[str] = Query(None, description="Search by name or notes"),
    tags: Optional[List[str]] = Query(None, description="Filter by tag names"),
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    # build filters from whatever params were passed in
    total, patients = await patient_service.search_patients(
        db=db,
        current_user=current_user,
        query=query,
        tags=tags,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
    )
    return PaginatedPatients(total=total, page=page, page_size=page_size, results=patients)


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient(
    patient_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    patient = await patient_service.get_patient(db, patient_id)
    check_patient_access(patient, current_user)
    return patient


@router.put("/{patient_id}", response_model=PatientResponse)
async def update_patient(
    patient_id: UUID,
    data: PatientUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_doctor),
):
    patient = await patient_service.get_patient(db, patient_id)
    check_patient_access(patient, current_user)
    return await patient_service.update_patient(db, patient_id, data, current_user)


@router.delete("/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_patient(
    patient_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),  # Only admins can delete
):
    await patient_service.delete_patient(db, patient_id)