import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, DateTime, ForeignKey, Enum as SQLEnum, Text, JSON, Uuid
)
from sqlalchemy.orm import relationship
import enum

try:
    from database import Base
except ImportError:
    from fastapi_backend.database import Base


class UserRole(str, enum.Enum):
    customer = "customer"
    worker = "worker"
    admin = "admin"
    helpline = "helpline"

class VerificationStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"

class BookingStatus(str, enum.Enum):
    requested = "requested"
    assigned = "assigned"
    in_progress = "in_progress"
    completed = "completed"
    cancelled = "cancelled"

class User(Base):
    __tablename__ = "users"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    firebase_uid = Column(String(128), unique=True, index=True, nullable=True)
    phone_number = Column(String(20), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(120), nullable=True)
    role = Column(SQLEnum(UserRole, name="user_role_enum"), nullable=False, default=UserRole.customer)
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    token_version = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    customer_profile = relationship("CustomerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    worker_profile = relationship("WorkerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")

class CustomerProfile(Base):
    __tablename__ = "customer_profiles"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    address = Column(String(255), nullable=False)
    city = Column(String(100), nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="customer_profile")

class WorkerProfile(Base):
    __tablename__ = "worker_profiles"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    service_categories = Column(JSON, nullable=False)  # e.g. ["Electrician", "Technician"]
    skills_description = Column(Text, nullable=False)
    experience_years = Column(Integer, default=0, nullable=False)
    service_area = Column(String(255), nullable=False)
    certificate_details = Column(String(255), nullable=True)
    profile_photo_url = Column(String(512), nullable=True)
    verification_status = Column(SQLEnum(VerificationStatus, name="verification_status_enum"), default=VerificationStatus.pending, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)
    rejection_reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="worker_profile")

class ServiceBooking(Base):
    __tablename__ = "service_bookings"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    service_category = Column(String(64), nullable=False)
    booking_time = Column(DateTime, nullable=False)
    status = Column(SQLEnum(BookingStatus, name="booking_status_enum"), default=BookingStatus.requested, nullable=False)
    address = Column(String(255), nullable=False)
    total_amount = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    action = Column(String(100), nullable=False)
    actor_id = Column(String(128), nullable=False)
    details = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)

class OTPVerification(Base):
    __tablename__ = "otp_verifications"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    phone_number = Column(String(20), index=True, nullable=False)
    otp_hash = Column(String(255), nullable=False)
    purpose = Column(String(32), nullable=False, default="registration")  # 'registration', 'password_reset', 'login'
    attempts = Column(Integer, default=0, nullable=False)
    is_used = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    resend_available_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    token_jti = Column(String(128), unique=True, index=True, nullable=False)
    revoked_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    expires_at = Column(DateTime, nullable=False)
