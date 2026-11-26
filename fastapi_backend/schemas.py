from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime
import uuid
try:
    from models import UserRole, VerificationStatus
except ImportError:
    from fastapi_backend.models import UserRole, VerificationStatus

class CustomerProfileBase(BaseModel):
    address: str = "Coimbatore, Tamil Nadu"
    city: str = "Coimbatore"
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class CustomerRegisterRequest(CustomerProfileBase):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone_number: str = Field(..., min_length=10, max_length=15)
    password: str = Field(..., min_length=6)
    confirm_password: Optional[str] = None
    email: Optional[EmailStr] = None
    otp: Optional[str] = None

class WorkerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone_number: str = Field(..., min_length=10, max_length=15)
    email: Optional[EmailStr] = None
    password: str = Field(..., min_length=6)
    confirm_password: Optional[str] = None
    service_categories: List[str] = Field(..., min_items=1)
    skills_description: str = Field(..., min_length=3)
    experience_years: int = Field(default=0, ge=0, le=50)
    service_area: str = Field(..., min_length=2)
    certificate_details: Optional[str] = None
    profile_photo_url: Optional[str] = None
    otp: Optional[str] = None

class SendOtpRequest(BaseModel):
    phone_number: str = Field(..., min_length=10, max_length=15)
    purpose: str = Field(default="registration")  # 'registration', 'password_reset', 'login'

class VerifyOtpRequest(BaseModel):
    phone_number: str = Field(..., min_length=10, max_length=15)
    otp: Optional[str] = None
    purpose: str = Field(default="registration")

class ForgotPasswordRequest(BaseModel):
    phone_number: str = Field(..., min_length=10, max_length=15)
    email: Optional[EmailStr] = None

class ResetPasswordRequest(BaseModel):
    phone_number: str = Field(..., min_length=10, max_length=15)
    email: Optional[EmailStr] = None
    new_password: str = Field(..., min_length=6)
    confirm_password: str = Field(..., min_length=6)
    otp: Optional[str] = None

class LoginRequest(BaseModel):
    phone_number: Optional[str] = None
    email: Optional[str] = None
    identifier: Optional[str] = None
    password: str = Field(..., min_length=1)
    requested_role: Optional[UserRole] = None

class CheckPhoneRequest(BaseModel):
    phone_number: str

class CheckPhoneResponse(BaseModel):
    exists: bool
    phone_number: str
    role: Optional[str] = None
    message: str

class CheckEmailRequest(BaseModel):
    email: EmailStr

class CheckEmailResponse(BaseModel):
    exists: bool
    email: str
    message: str

class CustomerProfileResponse(CustomerProfileBase):
    id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True

class WorkerProfileResponse(BaseModel):
    id: uuid.UUID
    service_categories: List[str]
    skills_description: str
    experience_years: int
    service_area: str
    certificate_details: Optional[str]
    profile_photo_url: Optional[str]
    verification_status: VerificationStatus
    reviewed_at: Optional[datetime]
    rejection_reason: Optional[str]

    class Config:
        from_attributes = True

class UserResponse(BaseModel):
    id: uuid.UUID
    firebase_uid: Optional[str] = None
    phone_number: str
    full_name: str
    email: Optional[str] = None
    role: UserRole
    is_active: bool
    is_verified: bool = False
    customer_profile: Optional[CustomerProfileResponse] = None
    worker_profile: Optional[WorkerProfileResponse] = None
    created_at: datetime

    class Config:
        from_attributes = True

class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class StatusResponse(BaseModel):
    status: str
    message: str
    details: Optional[dict] = None
