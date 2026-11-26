"""
Sakthi Seva – Database Models
All SQLAlchemy ORM models for the Cooperative Gig Services Platform.
"""
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Any
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, DateTime, ForeignKey,
    Enum as SQLEnum, Text, JSON, Uuid, Numeric, Index, Date, UniqueConstraint
)
from sqlalchemy.orm import relationship, backref, Mapped
import enum

def utc_now() -> datetime:
    """Return a timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)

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


class CertificateVerificationStatus(str, enum.Enum):
    pending = "pending"
    verified = "verified"
    rejected = "rejected"


class BookingStatus(str, enum.Enum):
    requested = "requested"
    assigned = "assigned"
    accepted = "accepted"
    rejected = "rejected"
    en_route = "en_route"
    arrived = "arrived"
    in_progress = "in_progress"
    completed = "completed"
    cancelled = "cancelled"
    rescheduled = "rescheduled"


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
    stripe = "stripe"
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
    is_verified = Column(Boolean, default=True, nullable=False)
    preferred_language = Column(String(5), default="en", nullable=False)
    token_version = Column(Integer, default=1, nullable=False)
    last_login_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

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
    created_at = Column(DateTime, default=utc_now, nullable=False)

    user = relationship("User", back_populates="customer_profile")


# ── Worker Profile ───────────────────────────────────────────────────

class WorkerProfile(Base):
    __tablename__ = "worker_profiles"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    profession = Column(String(64), nullable=True)  # e.g. "Painter", "Electrician", "Plumber", "Carpenter", "Driver", "Cleaner", "Gardener", "Caregiver", "Technician"
    service_categories = Column(JSON, nullable=False)  # e.g. ["Painting", "Painter"]
    skills_description = Column(Text, nullable=False)
    verified_skills = Column(JSON, nullable=True)  # e.g. ["Interior painting", "Waterproofing", "Exterior painting"]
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
    digital_id_number = Column(String(64), unique=True, nullable=True)
    skill_passport_data = Column(JSON, nullable=True)
    working_hours = Column(JSON, nullable=True)
    verification_status = Column(SQLEnum(VerificationStatus, name="verification_status_enum", create_constraint=False), default=VerificationStatus.pending, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)
    rejection_reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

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
    eligible_professions = Column(JSON, nullable=True)  # e.g. ["Painter"] for Painting, ["Electrician"] for Electrical
    eligible_skills = Column(JSON, nullable=True)  # e.g. ["Painting", "Wall painting", "Waterproofing"]
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)


# ── Service Bookings ─────────────────────────────────────────────────

class ServiceBooking(Base):
    __tablename__ = "service_bookings"

    id: Mapped[uuid.UUID] = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id: Mapped[uuid.UUID] = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    worker_id: Mapped[Optional[uuid.UUID]] = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    service_id: Mapped[Optional[uuid.UUID]] = Column(Uuid(as_uuid=True), ForeignKey("services.id"), nullable=True)
    service_category: Mapped[str] = Column(String(64), nullable=False)
    booking_type: Mapped[BookingType] = Column(SQLEnum(BookingType, name="booking_type_enum", create_constraint=False), default=BookingType.immediate, nullable=False)
    description: Mapped[Optional[str]] = Column(Text, nullable=True)
    booking_time: Mapped[datetime] = Column(DateTime, nullable=False)
    scheduled_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    worker_notified_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    accepted_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    en_route_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    arrived_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    started_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    completed_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    rejected_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    rejection_reason: Mapped[Optional[str]] = Column(Text, nullable=True)
    cancelled_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    rescheduled_at: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    status: Mapped[BookingStatus] = Column(SQLEnum(BookingStatus, name="booking_status_enum", create_constraint=False), default=BookingStatus.requested, nullable=False)
    address: Mapped[str] = Column(String(255), nullable=False)
    customer_latitude: Mapped[Optional[float]] = Column(Float, nullable=True)
    customer_longitude: Mapped[Optional[float]] = Column(Float, nullable=True)
    worker_latitude: Mapped[Optional[float]] = Column(Float, nullable=True)
    worker_longitude: Mapped[Optional[float]] = Column(Float, nullable=True)
    quoted_price: Mapped[Optional[float]] = Column(Numeric(10, 2), nullable=True)
    final_price: Mapped[Optional[float]] = Column(Numeric(10, 2), nullable=True)
    total_amount: Mapped[Optional[float]] = Column(Float, nullable=True)
    payment_status: Mapped[PaymentStatus] = Column(SQLEnum(PaymentStatus, name="payment_status_enum", create_constraint=False), default=PaymentStatus.pending, nullable=False)
    cancellation_reason: Mapped[Optional[str]] = Column(Text, nullable=True)
    is_emergency: Mapped[bool] = Column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    customer = relationship("User", foreign_keys=[customer_id])
    worker = relationship("User", foreign_keys=[worker_id])
    service = relationship("Service")
    payment = relationship("Payment", back_populates="booking", uselist=False)
    review = relationship("Review", back_populates="booking", uselist=False)
    status_history = relationship("BookingStatusHistory", back_populates="booking", cascade="all, delete-orphan", order_by="BookingStatusHistory.created_at.desc()")


# ── Booking Status History ───────────────────────────────────────────

class BookingStatusHistory(Base):
    __tablename__ = "booking_status_history"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id", ondelete="CASCADE"), nullable=False)
    from_status = Column(String(50), nullable=True)
    to_status = Column(String(50), nullable=False)
    changed_by_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    booking = relationship("ServiceBooking", back_populates="status_history")
    changed_by = relationship("User", foreign_keys=[changed_by_id])


# ── Worker Availability ───────────────────────────────────────────────

class WorkerAvailability(Base):
    __tablename__ = "worker_availability"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    day_of_week = Column(String(20), nullable=True)  # Monday, Tuesday, etc.
    start_time = Column(String(10), default="09:00", nullable=False)
    end_time = Column(String(10), default="18:00", nullable=False)
    is_available = Column(Boolean, default=True, nullable=False)
    notes = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    worker = relationship("User", foreign_keys=[worker_id])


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
    stripe_payment_intent_id = Column(String(120), nullable=True)
    stripe_client_secret = Column(String(255), nullable=True)
    status = Column(SQLEnum(PaymentStatus, name="payment_status_enum_pay", create_constraint=False), default=PaymentStatus.pending, nullable=False)
    platform_commission = Column(Numeric(10, 2), default=0, nullable=False)
    worker_payout = Column(Numeric(10, 2), default=0, nullable=False)
    receipt_number = Column(String(64), nullable=True)
    invoice_number = Column(String(64), nullable=True)
    welfare_fund_cut = Column(Numeric(10, 2), default=0, nullable=False)
    refund_status = Column(String(32), nullable=True)
    refund_amount = Column(Numeric(10, 2), default=0, nullable=False)
    refund_reason = Column(Text, nullable=True)
    paid_at = Column(DateTime, nullable=True)
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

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
    created_at = Column(DateTime, default=utc_now, nullable=False)

    booking = relationship("ServiceBooking", back_populates="review")


# ── Notifications ────────────────────────────────────────────────────

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    body = Column(Text, nullable=False)
    message = Column(Text, nullable=True)
    notification_type = Column(String(64), default="system", nullable=False)
    related_booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id", ondelete="SET NULL"), nullable=True, index=True)
    is_read = Column(Boolean, default=False, nullable=False)
    data = Column(JSON, nullable=True)
    delivery_status = Column(String(32), default="pending", nullable=False)  # pending, delivered, failed, skipped
    sent_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    user = relationship("User", back_populates="notifications")
    related_booking = relationship("ServiceBooking", foreign_keys=[related_booking_id])


# ── Device Tokens (FCM Push Notifications) ───────────────────────────

class DeviceToken(Base):
    __tablename__ = "device_tokens"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    device_token = Column(String(512), nullable=False, index=True)
    device_type = Column(String(32), default="web", nullable=False)  # web, android, ios
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", backref=backref("device_tokens", cascade="all, delete-orphan"))

    __table_args__ = (
        UniqueConstraint("user_id", "device_token", name="uq_user_device_token"),
    )


# ── Stored Files (Firebase Storage & Document Management) ─────────────

class StoredFile(Base):
    __tablename__ = "stored_files"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    file_type = Column(String(64), nullable=False)  # profile_photo, skill_certificate, assessment_doc, identity_doc, service_photo, complaint_attachment, admin_document
    category = Column(String(64), nullable=False)    # worker, customer, admin, helpline
    original_filename = Column(String(255), nullable=False)
    storage_path = Column(String(512), nullable=False, unique=True, index=True)
    download_url = Column(String(1024), nullable=True)
    content_type = Column(String(100), nullable=False)
    file_size = Column(Integer, nullable=False)  # bytes
    is_private = Column(Boolean, default=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", backref=backref("stored_files", cascade="all, delete-orphan"))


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
    created_at = Column(DateTime, default=utc_now, nullable=False)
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
    submitted_at = Column(DateTime, default=utc_now, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)

    worker = relationship("WorkerProfile", back_populates="verifications")


# ── Canonical Skills Catalog ──────────────────────────────────────────

class Skill(Base):
    __tablename__ = "skills"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    skill_name = Column(String(100), unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    active_status = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    service_mappings = relationship("ServiceSkillMapping", back_populates="skill", cascade="all, delete-orphan")
    worker_skills = relationship("WorkerSkill", back_populates="skill_rel")


# ── Service Skill Mapping ────────────────────────────────────────────

class ServiceSkillMapping(Base):
    __tablename__ = "service_skill_mapping"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    service_id = Column(Uuid(as_uuid=True), ForeignKey("services.id", ondelete="CASCADE"), nullable=False, index=True)
    skill_id = Column(Uuid(as_uuid=True), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True)
    is_required = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    service = relationship("Service", backref=backref("skill_mappings", cascade="all, delete-orphan"))
    skill = relationship("Skill", back_populates="service_mappings")

    __table_args__ = (
        UniqueConstraint("service_id", "skill_id", name="uq_service_skill"),
    )


# ── Worker Skills (Multi-Skill Verification & Database Relationship) ─────────

class WorkerSkill(Base):
    __tablename__ = "worker_skills"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_profile_id = Column(Uuid(as_uuid=True), ForeignKey("worker_profiles.id", ondelete="CASCADE"), nullable=True)
    skill_id = Column(Uuid(as_uuid=True), ForeignKey("skills.id", ondelete="SET NULL"), nullable=True, index=True)
    service_id = Column(Uuid(as_uuid=True), ForeignKey("services.id", ondelete="SET NULL"), nullable=True)
    skill_name = Column(String(100), nullable=False)
    experience_years = Column(Integer, default=0, nullable=False)
    verification_status = Column(String(32), default="pending", nullable=False)  # pending, approved, rejected, suspended
    is_verified = Column(Boolean, default=False, nullable=False)
    certificate_url = Column(String(512), nullable=True)
    assessment_record = Column(JSON, nullable=True)
    verified_by_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = Column(DateTime, nullable=True)
    verification_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    # Relationships
    worker_user = relationship("User", foreign_keys=[worker_id], backref=backref("worker_skills", cascade="all, delete-orphan"))
    worker_profile = relationship("WorkerProfile", foreign_keys=[worker_profile_id], backref=backref("worker_skills", cascade="all, delete-orphan"))
    skill_rel = relationship("Skill", back_populates="worker_skills")
    service = relationship("Service", foreign_keys=[service_id])
    verified_by = relationship("User", foreign_keys=[verified_by_id])

    __table_args__ = (
        UniqueConstraint("worker_id", "skill_name", name="uq_worker_skill_name"),
    )


# ── Worker Skill Certificates (Certificate Verification System) ──────

class WorkerCertificate(Base):
    __tablename__ = "worker_certificates"

    id: Mapped[uuid.UUID] = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id: Mapped[uuid.UUID] = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    worker_profile_id: Mapped[Optional[uuid.UUID]] = Column(Uuid(as_uuid=True), ForeignKey("worker_profiles.id", ondelete="SET NULL"), nullable=True, index=True)
    skill_id: Mapped[Optional[uuid.UUID]] = Column(Uuid(as_uuid=True), ForeignKey("skills.id", ondelete="SET NULL"), nullable=True, index=True)
    skill_name: Mapped[str] = Column(String(100), nullable=False)
    certificate_name: Mapped[str] = Column(String(150), nullable=False)
    certificate_id: Mapped[str] = Column(String(100), nullable=False, index=True)
    issuing_organization: Mapped[str] = Column(String(150), nullable=False)
    issue_date: Mapped[Optional[datetime]] = Column(Date, nullable=True)
    expiry_date: Mapped[Optional[datetime]] = Column(Date, nullable=True)
    document_url: Mapped[str] = Column(String(1024), nullable=False)
    file_type: Mapped[str] = Column(String(64), default="application/pdf", nullable=False)
    file_size_bytes: Mapped[Optional[int]] = Column(Integer, nullable=True)
    status: Mapped[str] = Column(String(32), default="pending", nullable=False, index=True)  # pending, verified, rejected
    verified_by_id: Mapped[Optional[uuid.UUID]] = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verification_date: Mapped[Optional[datetime]] = Column(DateTime, nullable=True)
    admin_notes: Mapped[Optional[str]] = Column(Text, nullable=True)
    rejection_reason: Mapped[Optional[str]] = Column(Text, nullable=True)
    created_at: Mapped[datetime] = Column(DateTime, default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    worker = relationship("User", foreign_keys=[worker_id], backref=backref("certificates", cascade="all, delete-orphan"))
    worker_profile = relationship("WorkerProfile", foreign_keys=[worker_profile_id], backref=backref("certificates", cascade="all, delete-orphan"))
    skill = relationship("Skill", foreign_keys=[skill_id])
    verified_by = relationship("User", foreign_keys=[verified_by_id])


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
    emergency_contact_name = Column(String(120), nullable=True)
    emergency_contact_phone = Column(String(20), nullable=True)
    emergency_contact_relationship = Column(String(60), nullable=True)
    blood_group = Column(String(10), nullable=True)
    safety_kit_issued = Column(Boolean, default=False, nullable=False)
    policy_expiry_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now, nullable=False)


# ── Audit Log ────────────────────────────────────────────────────────

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    action = Column(String(100), nullable=False)
    actor_id = Column(String(128), nullable=False)
    details = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=utc_now, nullable=False)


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
    created_at = Column(DateTime, default=utc_now, nullable=False)


# ── Revoked Tokens ───────────────────────────────────────────────────

class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    token_jti = Column(String(128), unique=True, index=True, nullable=False)
    revoked_at = Column(DateTime, default=utc_now, nullable=False)
    expires_at = Column(DateTime, nullable=False)


# ── AI / ML Models (Phase 2) ──────────────────────────────────────────

class AIWorkerRecommendation(Base):
    __tablename__ = "ai_worker_recommendations"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id"), nullable=True)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    service_category = Column(String(64), nullable=False)
    suitability_score = Column(Float, nullable=False)  # 0.0 to 1.0 (e.g. 0.95)
    rank = Column(Integer, default=1, nullable=False)
    distance_km = Column(Float, nullable=True)
    is_emergency = Column(Boolean, default=False, nullable=False)
    is_selected = Column(Boolean, default=False, nullable=False)
    feature_breakdown = Column(JSON, nullable=True)
    model_version = Column(String(32), default="xgboost_v1.0", nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    worker = relationship("User", foreign_keys=[worker_id])
    booking = relationship("ServiceBooking", foreign_keys=[booking_id])


class AIDemandForecast(Base):
    __tablename__ = "ai_demand_forecasts"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    forecast_date = Column(String(10), nullable=False)  # YYYY-MM-DD
    service_category = Column(String(64), nullable=False)
    location = Column(String(100), default="Coimbatore", nullable=False)
    projected_bookings = Column(Float, nullable=False)
    confidence_score = Column(Float, default=0.90, nullable=False)
    estimated_workers_needed = Column(Integer, default=1, nullable=False)
    model_version = Column(String(32), default="xgboost_regressor_v1.0", nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)


class AIModelPerformance(Base):
    __tablename__ = "ai_model_performance"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_type = Column(String(64), nullable=False)  # "worker_matching" | "demand_forecasting"
    model_version = Column(String(32), nullable=False)
    precision_score = Column(Float, nullable=True)
    recall_score = Column(Float, nullable=True)
    f1_score = Column(Float, nullable=True)
    roc_auc = Column(Float, nullable=True)
    mae = Column(Float, nullable=True)
    rmse = Column(Float, nullable=True)
    sample_size = Column(Integer, default=0, nullable=False)
    metrics_json = Column(JSON, nullable=True)
    evaluated_at = Column(DateTime, default=utc_now, nullable=False)


# ── Cooperative Society Model (Phase 3) ──────────────────────────────

class CooperativeSociety(Base):
    __tablename__ = "cooperative_societies"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    registration_number = Column(String(100), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    district = Column(String(100), nullable=False)
    state = Column(String(100), default="Tamil Nadu", nullable=False)
    address = Column(Text, nullable=True)
    president_name = Column(String(120), nullable=True)
    secretary_name = Column(String(120), nullable=True)
    contact_phone = Column(String(20), nullable=True)
    contact_email = Column(String(120), nullable=True)
    commission_rate = Column(Float, default=5.0, nullable=False)  # % retained by cooperative
    welfare_fund_rate = Column(Float, default=3.0, nullable=False)  # % diverted to welfare fund
    total_workers = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)


# ── Welfare Benefits Catalog (Phase 3) ───────────────────────────────

class WelfareBenefit(Base):
    __tablename__ = "welfare_benefits"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(200), nullable=False)
    code = Column(String(50), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    max_amount = Column(Float, default=10000.0, nullable=False)
    eligibility_criteria = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)


# ── Welfare Application Tracking (Phase 3) ───────────────────────────

class WelfareApplication(Base):
    __tablename__ = "welfare_applications"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    benefit_type = Column(String(100), nullable=False)
    amount_requested = Column(Float, nullable=False)
    amount_approved = Column(Float, default=0.0, nullable=False)
    reason = Column(Text, nullable=False)
    document_url = Column(String(512), nullable=True)
    status = Column(String(32), default="pending", nullable=False)  # pending, approved, rejected, disbursed
    admin_remarks = Column(Text, nullable=True)
    submitted_at = Column(DateTime, default=utc_now, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)

    worker = relationship("User", foreign_keys=[worker_id])


# ── Worker Grievance Redressal (Phase 3) ─────────────────────────────

class WorkerGrievance(Base):
    __tablename__ = "worker_grievances"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id"), nullable=True)
    category = Column(String(64), nullable=False)  # wage_dispute, customer_misconduct, unsafe_environment, unfair_rating, cooperative_matter
    subject = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(32), default="open", nullable=False)  # open, in_investigation, resolved, rejected
    resolution_notes = Column(Text, nullable=True)
    assigned_admin_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    resolved_at = Column(DateTime, nullable=True)

    worker = relationship("User", foreign_keys=[worker_id])
    booking = relationship("ServiceBooking", foreign_keys=[booking_id])


# ── AI-Based Pricing Proposal & Assistance (Phase 3) ─────────────────

class AIPricingProposal(Base):
    __tablename__ = "ai_pricing_proposals"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    service_category = Column(String(64), nullable=False)
    job_complexity = Column(String(32), default="standard", nullable=False)  # standard, moderate, complex, emergency
    location = Column(String(100), default="Coimbatore", nullable=False)
    suggested_min_price = Column(Float, nullable=False)
    suggested_base_price = Column(Float, nullable=False)
    suggested_max_price = Column(Float, nullable=False)
    historical_avg_price = Column(Float, nullable=False)
    market_demand_factor = Column(Float, default=1.0, nullable=False)
    status = Column(String(32), default="proposed", nullable=False)  # proposed, approved, rejected
    approved_by = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    admin_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    reviewed_at = Column(DateTime, nullable=True)


# ── PHASE 5: SMART FEATURES, INNOVATION & COOPERATIVE ECOSYSTEM ────────

# 1. Family & Multiple Address Management
class CustomerAddress(Base):
    __tablename__ = "customer_addresses"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    label = Column(String(50), default="Home", nullable=False)  # Home, Office, Parents, Other
    recipient_name = Column(String(120), nullable=True)
    phone_number = Column(String(20), nullable=True)
    address_line = Column(Text, nullable=False)
    landmark = Column(String(120), nullable=True)
    city = Column(String(80), default="Coimbatore", nullable=False)
    district = Column(String(80), default="Coimbatore", nullable=False)
    postal_code = Column(String(12), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    is_default = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    customer = relationship("User", foreign_keys=[customer_id])


# 2. Customer Favourite Workers
class CustomerFavouriteWorker(Base):
    __tablename__ = "customer_favourite_workers"
    __table_args__ = (UniqueConstraint("customer_id", "worker_id", name="uq_customer_fav_worker"),)

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    customer = relationship("User", foreign_keys=[customer_id])
    worker = relationship("User", foreign_keys=[worker_id])


# 3. Recurring Service Booking Schedules
class RecurringBookingSchedule(Base):
    __tablename__ = "recurring_booking_schedules"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    service_category = Column(String(64), nullable=False)
    address = Column(Text, nullable=False)
    frequency = Column(String(32), default="weekly", nullable=False)  # daily, weekly, bi_weekly, monthly
    preferred_time_slot = Column(String(32), default="10:00 AM", nullable=False)
    day_of_week = Column(String(20), default="Monday", nullable=True)
    day_of_month = Column(Integer, default=1, nullable=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    is_paused = Column(Boolean, default=False, nullable=False)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    updated_at = Column(DateTime, default=utc_now, nullable=False)

    customer = relationship("User", foreign_keys=[customer_id])


# 4. Worker Availability & Leave Calendar
class WorkerLeaveCalendar(Base):
    __tablename__ = "worker_leave_calendar"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    leave_date = Column(Date, nullable=False)
    leave_type = Column(String(32), default="personal", nullable=False)  # holiday, sick_leave, personal
    reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    worker = relationship("User", foreign_keys=[worker_id])


# 5. Worker Training & Learning Portal
class WorkerTrainingCourse(Base):
    __tablename__ = "worker_training_courses"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(200), nullable=False)
    title_ta = Column(String(200), nullable=True)
    category = Column(String(64), nullable=False)  # Electrical Safety, Modern Plumbing, Customer Relations, etc.
    description = Column(Text, nullable=False)
    video_url = Column(String(255), nullable=True)
    duration_minutes = Column(Integer, default=30, nullable=False)
    is_mandatory_safety = Column(Boolean, default=False, nullable=False)
    skills_awarded = Column(JSON, nullable=True)
    badge_name = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)


class WorkerCourseEnrollment(Base):
    __tablename__ = "worker_course_enrollments"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    course_id = Column(Uuid(as_uuid=True), ForeignKey("worker_training_courses.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(32), default="enrolled", nullable=False)  # enrolled, in_progress, completed
    progress_percent = Column(Integer, default=0, nullable=False)
    quiz_score = Column(Float, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    certificate_id = Column(String(64), nullable=True)

    worker = relationship("User", foreign_keys=[worker_id])
    course = relationship("WorkerTrainingCourse", foreign_keys=[course_id])


# 6. Community Notice Board
class CommunityNotice(Base):
    __tablename__ = "community_notices"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(200), nullable=False)
    title_ta = Column(String(200), nullable=True)
    content = Column(Text, nullable=False)
    content_ta = Column(Text, nullable=True)
    category = Column(String(32), default="general", nullable=False)  # general, training, meeting, welfare, safety
    target_role = Column(String(32), default="all", nullable=False)  # all, worker, customer
    is_pinned = Column(Boolean, default=False, nullable=False)
    author_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    author = relationship("User", foreign_keys=[author_id])


# 7. Trust & Safety: Service Disputes
class ServiceDispute(Base):
    __tablename__ = "service_disputes"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    booking_id = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id", ondelete="CASCADE"), nullable=False)
    raised_by_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    reason = Column(String(128), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(32), default="open", nullable=False)  # open, investigating, resolved, dismissed
    resolution_action = Column(Text, nullable=True)
    refund_amount = Column(Float, default=0.0, nullable=False)
    assigned_officer_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
    resolved_at = Column(DateTime, nullable=True)

    booking = relationship("ServiceBooking", foreign_keys=[booking_id])
    raised_by = relationship("User", foreign_keys=[raised_by_id])


# 8. Trust & Safety: User Report & Block
class UserReportBlock(Base):
    __tablename__ = "user_report_blocks"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    reporter_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    reported_user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    report_type = Column(String(64), nullable=False)  # misbehavior, harassment, overcharging, no_show, unsafe_conduct
    details = Column(Text, nullable=False)
    is_blocked = Column(Boolean, default=False, nullable=False)
    status = Column(String(32), default="pending", nullable=False)  # pending, reviewed, action_taken
    created_at = Column(DateTime, default=utc_now, nullable=False)

    reporter = relationship("User", foreign_keys=[reporter_id])
    reported_user = relationship("User", foreign_keys=[reported_user_id])


# 9. Gamification & Worker Recognition Badges
class WorkerBadge(Base):
    __tablename__ = "worker_badges"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    badge_code = Column(String(64), nullable=False)  # safety_pro, master_craftsman, 50_jobs_club, top_rated, cooperative_pioneer
    badge_title = Column(String(120), nullable=False)
    badge_icon = Column(String(32), default="award", nullable=False)
    category = Column(String(32), default="skill", nullable=False)  # skill, milestone, safety, cooperative
    awarded_at = Column(DateTime, default=utc_now, nullable=False)

    worker = relationship("User", foreign_keys=[worker_id])


# 10. Live Worker Location Tracking
class WorkerLiveLocation(Base):
    __tablename__ = "worker_live_locations"

    id: Mapped[uuid.UUID] = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id: Mapped[uuid.UUID] = Column(Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    booking_id: Mapped[Optional[uuid.UUID]] = Column(Uuid(as_uuid=True), ForeignKey("service_bookings.id", ondelete="SET NULL"), nullable=True)
    latitude: Mapped[float] = Column(Float, nullable=False)
    longitude: Mapped[float] = Column(Float, nullable=False)
    heading: Mapped[Optional[float]] = Column(Float, nullable=True)
    speed_kmh: Mapped[Optional[float]] = Column(Float, nullable=True)
    is_sharing: Mapped[bool] = Column(Boolean, default=True, nullable=False)
    updated_at: Mapped[datetime] = Column(DateTime, default=utc_now, nullable=False)

    worker = relationship("User", foreign_keys=[worker_id])
    booking = relationship("ServiceBooking", foreign_keys=[booking_id])

