import uuid
from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import (
    Column, String, Text, DateTime, ForeignKey,
    Enum, Table, Boolean, Integer, Index, func
)
from sqlalchemy.dialects.postgresql import UUID, JSONB, TSVECTOR
from sqlalchemy.orm import relationship

from app.db.session import Base


class UserRole(str, PyEnum):
    ADMIN = "admin"
    DOCTOR = "doctor"


class MediaType(str, PyEnum):
    IMAGE = "image"
    VIDEO = "video"


class ProcessingStatus(str, PyEnum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


patient_tags = Table(
    "patient_tags",
    Base.metadata,
    Column("patient_id", UUID(as_uuid=True), ForeignKey("patients.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", UUID(as_uuid=True), ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.DOCTOR)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Changed from selectin to select to avoid async issues
    patients = relationship("Patient", back_populates="doctor", lazy="select")

    def __repr__(self):
        return f"<User {self.email} role={self.role}>"


class Tag(Base):
    __tablename__ = "tags"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(100), unique=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    patients = relationship("Patient", secondary=patient_tags, back_populates="tags")

    def __repr__(self):
        return f"<Tag {self.name}>"


class Patient(Base):
    __tablename__ = "patients"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    full_name = Column(String(255), nullable=False)
    date_of_birth = Column(DateTime(timezone=True), nullable=True)
    gender = Column(String(20), nullable=True)
    contact_number = Column(String(20), nullable=True)
    email = Column(String(255), nullable=True)
    address = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)

    doctor_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    search_vector = Column(TSVECTOR, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    doctor = relationship("User", back_populates="patients")
    tags = relationship("Tag", secondary=patient_tags, back_populates="patients", lazy="selectin")
    media = relationship("Media", back_populates="patient", cascade="all, delete-orphan", lazy="selectin")
    

    __table_args__ = (
        Index("ix_patients_doctor_created", "doctor_id", "created_at"),
        Index("ix_patients_search_vector", "search_vector", postgresql_using="gin"),
    )

    def __repr__(self):
        return f"<Patient {self.full_name}>"


class Media(Base):
    __tablename__ = "media"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    patient_id = Column(UUID(as_uuid=True), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)

    original_filename = Column(String(500), nullable=False)
    stored_filename = Column(String(500), nullable=False)
    file_path = Column(String(1000), nullable=False)
    media_type = Column(Enum(MediaType), nullable=False)
    mime_type = Column(String(100), nullable=True)
    file_size_bytes = Column(Integer, nullable=True)

    status = Column(Enum(ProcessingStatus), default=ProcessingStatus.PENDING, nullable=False, index=True)
    celery_task_id = Column(String(255), nullable=True)
    thumbnail_path = Column(String(1000), nullable=True)
    extracted_metadata = Column(JSONB, nullable=True)
    processing_error = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    processed_at = Column(DateTime(timezone=True), nullable=True)

    patient = relationship("Patient", back_populates="media")

    def __repr__(self):
        return f"<Media {self.original_filename} status={self.status}>"