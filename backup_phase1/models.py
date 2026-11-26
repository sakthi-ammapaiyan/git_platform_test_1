"""
Sakthi Seva – Database Models
All SQLAlchemy ORM models for the Cooperative Gig Services Platform.
"""
import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, DateTime, ForeignKey,
    Enum as SQLEnum, Text, JSON, Uuid, Numeric, Index
)
from sqlalchemy.orm import relationship
import enum

try:
    from database import Base
except ImportError:
    from fastapi_backend.database import Base


# ── Enumerations ──────────────────────────────────────────────────────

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
    accepted = "accepted"
    en_route = "en_route"
    in_progress = "in_progress"
    completed = "completed"
    cancelled = "cancelled"


class BookingType(str, enum.Enum):
    immediate = "immediate"
    scheduled = "scheduled"
    emergency = "emergency"


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    created = "created"
    authorized = "authorized"
    captured = "captured"
    paid = "paid"
    failed = "failed"
    refunded = "refunded"


class PaymentMethod(str, enum.Enum):
    razorpay = "razorpay"
    upi = "upi"
    cash = "cash"


class TicketStatus(str, enum.Enum):
    open = "open"
    in_progress = "in_progress"
    resolved = "resolved"
    closed = "closed"


class TicketPriority(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class NotificationType(str, enum.Enum):
    booking = "booking"
    payment = "payment"
    verification = "verification"
    system = "system"
    emergency = "emergency"


class DocumentType(str, enum.Enum):
    aadhaar = "aadhaar"
    pan = "pan"
    skill_certificate = "skill_certificate"
    cooperative_membership = "cooperative_membership"
    other = "other"


# ── Core User Model ──────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    firebase_uid = Column(String(128), unique=True, index=True, nullable=True)
    phone_number = Column(String(20), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(120), nullable=True)
    role = Column(SQLEnum(UserRole, name="user_role_enum", create_constraint=False), nullable=False, default=UserRole.customer)
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    preferred_language = Column(String(5), default="en", nullable=False)
    token_version = Column(Integer, default=1, nullable=False)
    last_login_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    customer_profile = relationship("CustomerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    worker_profile = relationship("WorkerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


# ── Customer Profile ─────────────────────────────────────────────────

class CustomerProfile(Base):
    __tablename__ = "customer_profiles"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    address = Column(String(255), nullable=False)
    city = Column(String(100), nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    profile_image_url = Column(String(512), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="customer_profile")


# ── Worker Profile ───────────────────────────────────────────────────

class WorkerProfile(Base):
    __tablename__ = "worker_profiles"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    service_categories = Column(JSON, nullable=False)  # e.g. ["Electrician", "Technician"]
    skills_description = Column(Text, nullable=False)
    experience_years = Column(Integer, default=0, nullable=False)
    service_area = Column(String(255), nullable=False)
    service_radius_km = Column(Float, default=10.0, nullable=False)
    certificate_details = Column(String(255), nullable=True)
    profile_photo_url = Column(String(512), nullable=True)
    is_available = Column(Boolean, default=True, nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    average_rating = Column(Float, default=0.0, nullable=False)
    total_jobs_completed = Column(Integer, default=0, nullable=False)
    total_earnings = Column(Numeric(12, 2), default=0, nullable=False)
    cooperative_member_id = Column(String(100), nullable=True)
    verification_status = Column(SQLEnum(VerificationStatus, name="verification_status_enum", create_constraint=False), default=VerificationStatus.pending, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)
    rejection_reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="worker_profile")
    verifications = relationship("WorkerVerification", back_populates="worker", cascade="all, delete-orphan")


# ── Service Catalog ──────────────────────────────────────────────────

class Service(Base):
    __tablename__ = "services"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name_en = Column(String(100), nullable=False)
    name_ta = Column(String(100), nullable=True)
    category = Column(String(64), nullable=False)
    description_en = Column(Text, nullable=True)
    description_ta = Column(Text, nullable=True)
    icon = Column(String(50), nullable=True)
    base_price = Column(Numeric(10, 2), default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


# ── Service Bookings ─────────────────────────────────────────────────

class ServiceBooking(Base):
    __tablename__ = "service_bookings"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    service_id = Column(Uuid(as_uuid=True), ForeignKey("services.id"), nullable=True)
    service_category = Column(String(64), nullable=False)
    booking_type = Column(SQLEnum(BookingType, name="booking_type_enum", create_constraint=False), default=BookingType.immediate, nullable=False)
    description = Column(Text, nullable=True)
    booking_time = Column(DateTime, nullable=False)
    scheduled_at = Column(DateTime, nullable=True)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    status = Column(SQLEnum(BookingStatus, name="booking_status_enum", create_constraint=False), default=BookingStatus.requested, nullable=False)
    address = Column(String(255), nullable=False)
    customer_latitude = Column(Float, nullable=True)
    customer_longitude = Column(Float, nullable=True)
    quoted_price = Column(Numeric(10, 2), nullable=True)
    final_price = Column(Numeric(10, 2), nullable=True)
    total_amount = Column(Float, nullable=True)
    payment_status = Column(SQLEnum(PaymentStatus, name="payment_status_enum", create_constraint=False), default=PaymentStatus.pending, nullable=False)
    cancellation_reason = Column(Text, nullable=True)
    is_emergency = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationships
    customer = relationship("User", foreign_keys=[customer_id])
    worker = relationship("User", foreign_keys=[worker_id])
    service = relationship("Service")
    payment = relationship("Payment", back_populates="booking", uselist=False)
    review = relationship("Review", back_populates="booking", uselist=False)


# ── Payments ─────────────────────────────────────────────────────────

class Payment(Base):
    __tablename__ = "payments"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id"), nullable=False)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    amount = Column(Numeric(10, 2), nullable=False)
    currency = Column(String(3), default="INR", nullable=False)
    payment_method = Column(SQLEnum(PaymentMethod, name="payment_method_enum", create_constraint=False), default=PaymentMethod.razorpay, nullable=False)
    razorpay_order_id = Column(String(100), nullable=True)
    razorpay_payment_id = Column(String(100), nullable=True)
    razorpay_signature = Column(String(255), nullable=True)
    status = Column(SQLEnum(PaymentStatus, name="payment_status_enum_pay", create_constraint=False), default=PaymentStatus.pending, nullable=False)
    platform_commission = Column(Numeric(10, 2), default=0, nullable=False)
    worker_payout = Column(Numeric(10, 2), default=0, nullable=False)
    paid_at = Column(DateTime, nullable=True)
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    booking = relationship("ServiceBooking", back_populates="payment")


# ── Reviews ──────────────────────────────────────────────────────────

class Review(Base):
    __tablename__ = "reviews"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id"), unique=True, nullable=False)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    rating = Column(Integer, nullable=False)  # 1-5
    comment = Column(Text, nullable=True)
    worker_reply = Column(Text, nullable=True)
    is_flagged = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    booking = relationship("ServiceBooking", back_populates="review")


# ── Notifications ────────────────────────────────────────────────────

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    notification_type = Column(SQLEnum(NotificationType, name="notification_type_enum", create_constraint=False), default=NotificationType.system, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    data = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")


# ── Support Tickets (Helpline) ───────────────────────────────────────

class SupportTicket(Base):
    __tablename__ = "support_tickets"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    assigned_agent_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id"), nullable=True)
    subject = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(SQLEnum(TicketStatus, name="ticket_status_enum", create_constraint=False), default=TicketStatus.open, nullable=False)
    priority = Column(SQLEnum(TicketPriority, name="ticket_priority_enum", create_constraint=False), default=TicketPriority.medium, nullable=False)
    resolution_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    resolved_at = Column(DateTime, nullable=True)

    customer = relationship("User", foreign_keys=[customer_id])
    agent = relationship("User", foreign_keys=[assigned_agent_id])


# ── Worker Verification Documents ────────────────────────────────────

class WorkerVerification(Base):
    __tablename__ = "worker_verifications"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("worker_profiles.id", ondelete="CASCADE"), nullable=False)
    document_type = Column(SQLEnum(DocumentType, name="document_type_enum", create_constraint=False), nullable=False)
    document_url = Column(String(512), nullable=False)
    status = Column(SQLEnum(VerificationStatus, name="doc_verification_status_enum", create_constraint=False), default=VerificationStatus.pending, nullable=False)
    reviewed_by = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    rejection_reason = Column(Text, nullable=True)
    submitted_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)

    worker = relationship("WorkerProfile", back_populates="verifications")


# ── Worker Welfare ───────────────────────────────────────────────────

class WorkerWelfare(Base):
    __tablename__ = "worker_welfare"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), unique=True, nullable=False)
    insurance_policy_number = Column(String(100), nullable=True)
    insurance_provider = Column(String(100), nullable=True)
    insurance_status = Column(String(20), default="pending", nullable=False)
    welfare_fund_balance = Column(Numeric(10, 2), default=0, nullable=False)
    total_hours_worked = Column(Float, default=0, nullable=False)
    training_certifications = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)


# ── Audit Log ────────────────────────────────────────────────────────

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    action = Column(String(100), nullable=False)
    actor_id = Column(String(128), nullable=False)
    details = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)


# ── OTP Verification ─────────────────────────────────────────────────

class OTPVerification(Base):
    __tablename__ = "otp_verifications"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    phone_number = Column(String(20), index=True, nullable=False)
    otp_hash = Column(String(255), nullable=False)
    purpose = Column(String(32), nullable=False, default="registration")
    attempts = Column(Integer, default=0, nullable=False)
    is_used = Column(Boolean, default=False, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    resend_available_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


# ── Revoked Tokens ───────────────────────────────────────────────────

class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    token_jti = Column(String(128), unique=True, index=True, nullable=False)
    revoked_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    expires_at = Column(DateTime, nullable=False)
