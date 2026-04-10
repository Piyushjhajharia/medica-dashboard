from uuid import UUID
from typing import Optional, List
from datetime import datetime

from sqlalchemy import select, func, and_, insert, delete
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from fastapi import HTTPException, status

from app.models.models import Patient, Tag, User, UserRole, patient_tags
from app.schemas.schemas import PatientCreate, PatientUpdate
from app.core.logging import get_logger

logger = get_logger(__name__)


async def get_or_create_tag(db: AsyncSession, name: str) -> UUID:
    name = name.strip().lower()
    result = await db.execute(select(Tag.id).where(Tag.name == name))
    tag_id = result.scalar_one_or_none()
    if not tag_id:
        new_tag = Tag(name=name)
        db.add(new_tag)
        await db.flush()
        tag_id = new_tag.id
    return tag_id


async def set_patient_tags(db: AsyncSession, patient_id: UUID, tag_names: List[str]):
    await db.execute(delete(patient_tags).where(patient_tags.c.patient_id == patient_id))
    for name in tag_names:
        tag_id = await get_or_create_tag(db, name)
        await db.execute(insert(patient_tags).values(patient_id=patient_id, tag_id=tag_id))


async def fetch_patient(db: AsyncSession, patient_id: UUID) -> Patient:
    result = await db.execute(
        select(Patient)
        .options(selectinload(Patient.tags), selectinload(Patient.media))
        .where(Patient.id == patient_id)
    )
    patient = result.scalar_one_or_none()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # attach doctor name dynamically — not stored in DB
    if patient.doctor_id:
        doc_result = await db.execute(select(User).where(User.id == patient.doctor_id))
        doctor = doc_result.scalar_one_or_none()
        object.__setattr__(patient, 'doctor_name', doctor.full_name if doctor else None)
    else:
        object.__setattr__(patient, 'doctor_name', None)

    return patient

async def create_patient(db: AsyncSession, data: PatientCreate, current_user: User) -> Patient:
    if current_user.role == UserRole.DOCTOR:
        data.doctor_id = current_user.id

    patient = Patient(
        full_name=data.full_name,
        date_of_birth=data.date_of_birth,
        gender=data.gender,
        contact_number=data.contact_number,
        email=data.email,
        address=data.address,
        notes=data.notes,
        doctor_id=data.doctor_id,
    )
    db.add(patient)
    await db.flush()

    if data.tag_names:
        await set_patient_tags(db, patient.id, data.tag_names)

    await db.commit()
    logger.info("Patient created", patient_id=str(patient.id))
    return await fetch_patient(db, patient.id)


async def get_patient(db: AsyncSession, patient_id: UUID) -> Patient:
    return await fetch_patient(db, patient_id)


async def update_patient(db: AsyncSession, patient_id: UUID, data: PatientUpdate, current_user: User) -> Patient:
    patient = await fetch_patient(db, patient_id)

    update_data = data.model_dump(exclude_unset=True, exclude={"tag_names"})
    if current_user.role == UserRole.DOCTOR:
        update_data.pop("doctor_id", None)

    for field, value in update_data.items():
        setattr(patient, field, value)

    if data.tag_names is not None:
        await set_patient_tags(db, patient_id, data.tag_names)

    await db.commit()
    logger.info("Patient updated", patient_id=str(patient_id))
    return await fetch_patient(db, patient_id)


async def delete_patient(db: AsyncSession, patient_id: UUID) -> None:
    patient = await fetch_patient(db, patient_id)
    await db.delete(patient)
    await db.commit()
    logger.info("Patient deleted", patient_id=str(patient_id))


async def search_patients(
    db: AsyncSession,
    current_user: User,
    query: Optional[str] = None,
    tags: Optional[List[str]] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    page: int = 1,
    page_size: int = 20,
):
    stmt = select(Patient).options(selectinload(Patient.tags))
    conditions = []

    if current_user.role == UserRole.DOCTOR:
        conditions.append(Patient.doctor_id == current_user.id)

    if query:
        conditions.append(
            Patient.full_name.ilike(f"%{query}%")
        )
    if tags:
        for tag_name in tags:
            tag_subq = (
                select(patient_tags.c.patient_id)
                .join(Tag, Tag.id == patient_tags.c.tag_id)
                .where(Tag.name.ilike(f"%{tag_name.strip().lower()}%"))
                .scalar_subquery()
            )
            conditions.append(Patient.id.in_(tag_subq))

    if date_from:
        conditions.append(Patient.created_at >= date_from)
    if date_to:
        conditions.append(Patient.created_at <= date_to)

    if conditions:
        stmt = stmt.where(and_(*conditions))

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total_result = await db.execute(count_stmt)
    total = total_result.scalar()

    stmt = stmt.order_by(Patient.created_at.desc())
    stmt = stmt.offset((page - 1) * page_size).limit(page_size)

    result = await db.execute(stmt)
    patients = result.scalars().all()

    return total, patients