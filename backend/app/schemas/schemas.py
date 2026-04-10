# pydantic schemas for request validation and response formatting

from datetime import datetime
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, EmailStr, field_validator, Field
from app.models.models import UserRole, MediaType, ProcessingStatus


# Auth

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: UUID
    role: UserRole


class TokenData(BaseModel):
    user_id: Optional[str] = None
    role: Optional[str] = None


# User

class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str = Field(..., min_length=8, max_length=72)
    role: UserRole = UserRole.DOCTOR

    @field_validator("password")
    @classmethod
    def password_min_length(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class UserResponse(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: UserRole
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# Tag Schemas 

class TagCreate(BaseModel):
    name: str

class TagResponse(BaseModel):
    id: UUID
    name: str
    model_config = {"from_attributes": True}


# Patient Schemas 

class PatientCreate(BaseModel):
    full_name: str
    date_of_birth: Optional[datetime] = None
    gender: Optional[str] = None
    contact_number: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    notes: Optional[str] = None
    doctor_id: Optional[UUID] = None
    tag_names: Optional[List[str]] = []


class PatientUpdate(BaseModel):
    full_name: Optional[str] = None
    date_of_birth: Optional[datetime] = None
    gender: Optional[str] = None
    contact_number: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    notes: Optional[str] = None
    doctor_id: Optional[UUID] = None
    tag_names: Optional[List[str]] = None


class PatientResponse(BaseModel):
    id: UUID
    full_name: str
    date_of_birth: Optional[datetime]
    gender: Optional[str]
    contact_number: Optional[str]
    email: Optional[str]
    address: Optional[str]
    notes: Optional[str]
    doctor_id: Optional[UUID]
    doctor_name: Optional[str] = None
    tags: List[TagResponse] = []
    media: List["MediaResponse"] = []
    created_at: datetime
    updated_at: Optional[datetime]

    model_config = {"from_attributes": True}


class PatientListResponse(BaseModel):
    # This one is for lighter version, used for list view, skips media to avoid extra queries
    id: UUID
    full_name: str
    date_of_birth: Optional[datetime]
    gender: Optional[str]
    contact_number: Optional[str]
    email: Optional[str]
    doctor_id: Optional[UUID]
    tags: List[TagResponse] = []
    created_at: datetime

    model_config = {"from_attributes": True}


# Search Schema
class PatientSearchParams(BaseModel):
    query: Optional[str] = None          # partial name / full-text
    tags: Optional[List[str]] = None     # filter by tag names
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    page: int = 1
    page_size: int = 20

class PaginatedPatients(BaseModel):
    total: int
    page: int
    page_size: int
    results: List[PatientListResponse]


# Media Schemas

class MediaResponse(BaseModel):
    id: UUID
    patient_id: UUID
    original_filename: str
    media_type: MediaType
    mime_type: Optional[str]
    file_size_bytes: Optional[int]
    status: ProcessingStatus
    thumbnail_path: Optional[str]
    extracted_metadata: Optional[dict]
    processing_error: Optional[str]
    created_at: datetime
    processed_at: Optional[datetime]

    model_config = {"from_attributes": True}


# Forward reference resolution
PatientResponse.model_rebuild()
