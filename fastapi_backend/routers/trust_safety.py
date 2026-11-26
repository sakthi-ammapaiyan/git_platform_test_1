"""
Sakthi Seva – Trust, Safety, Dispute Management & Reporting Router (Phase 5)
Handles service dispute escalation, user reporting/blocking, and bilingual safety guidelines.
"""
import uuid
from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc

try:
    from database import get_db
    from models import (
        User, UserRole, ServiceBooking, ServiceDispute, UserReportBlock,
        Notification, NotificationType, AuditLog
    )
    from auth_middleware import get_current_user, require_roles
    from services.notification_service import create_notification
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, UserRole, ServiceBooking, ServiceDispute, UserReportBlock,
        Notification, NotificationType, AuditLog
    )
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.notification_service import create_notification

router = APIRouter(prefix="/api/trust-safety", tags=["Trust & Safety"])


# ── Schemas ───────────────────────────────────────────────────────────

class DisputeCreate(BaseModel):
    booking_id: uuid.UUID
    reason: str = Field(..., min_length=3, max_length=128)
    description: str = Field(..., min_length=10)
    refund_amount: Optional[float] = 0.0


class DisputeResolve(BaseModel):
    status: str = Field(..., description="resolved | dismissed")
    resolution_action: str
    refund_amount: Optional[float] = 0.0


class UserReportCreate(BaseModel):
    reported_user_id: uuid.UUID
    report_type: str = Field(..., description="misbehavior | harassment | overcharging | no_show | unsafe_conduct")
    details: str = Field(..., min_length=5)
    is_blocked: bool = False


# ── Disputes Endpoints ────────────────────────────────────────────────

@router.post("/disputes", status_code=status.HTTP_201_CREATED)
def raise_dispute(
    req: DisputeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """File a formal service dispute regarding a booking."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == req.booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Service booking not found.")

    # Only participants can file a dispute
    if str(booking.customer_id) != str(current_user.id) and str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You are not authorized to raise a dispute for this booking.")

    dispute = ServiceDispute(
        booking_id=req.booking_id,
        raised_by_id=current_user.id,
        reason=req.reason,
        description=req.description,
        refund_amount=req.refund_amount or 0.0,
        status="open"
    )
    db.add(dispute)
    db.commit()
    db.refresh(dispute)

    # Notify Helpline/Admin
    try:
        admins = db.query(User).filter(User.role.in_([UserRole.admin, UserRole.helpline])).all()
        for a in admins:
            create_notification(
                db=db,
                user_id=a.id,
                event_key="service_dispute",
                context={"service": booking.service_category, "reason": req.reason},
                notif_type=NotificationType.system,
                override_title="New Service Dispute Raised",
                override_body=f"Dispute raised on {booking.service_category} by {current_user.full_name}: {req.reason}"
            )
    except Exception:
        pass

    return {
        "status": "success",
        "dispute_id": str(dispute.id),
        "message": "Service dispute registered successfully. A cooperative grievance officer has been assigned to investigate."
    }


@router.get("/disputes")
def list_disputes(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List service disputes. Customers/Workers see their own; Admin/Helpline see all."""
    query = db.query(ServiceDispute)
    if current_user.role in [UserRole.customer, UserRole.worker]:
        query = query.filter(ServiceDispute.raised_by_id == current_user.id)
    if status_filter:
        query = query.filter(ServiceDispute.status == status_filter)

    disputes = query.order_by(desc(ServiceDispute.created_at)).all()
    results = []
    for d in disputes:
        results.append({
            "id": str(d.id),
            "booking_id": str(d.booking_id),
            "service_category": d.booking.service_category if d.booking else "Service",
            "raised_by_name": d.raised_by.full_name if d.raised_by else "User",
            "reason": d.reason,
            "description": d.description,
            "status": d.status,
            "resolution_action": d.resolution_action,
            "refund_amount": float(d.refund_amount or 0.0),
            "created_at": d.created_at,
            "resolved_at": d.resolved_at
        })
    return results


@router.put("/disputes/{dispute_id}/resolve")
def resolve_dispute(
    dispute_id: uuid.UUID,
    req: DisputeResolve,
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Cooperative Officer resolves a service dispute."""
    dispute = db.query(ServiceDispute).filter(ServiceDispute.id == dispute_id).first()
    if not dispute:
        raise HTTPException(status_code=404, detail="Dispute not found.")

    dispute.status = req.status
    dispute.resolution_action = req.resolution_action
    dispute.refund_amount = req.refund_amount or 0.0
    dispute.assigned_officer_id = current_admin.id
    dispute.resolved_at = datetime.utcnow()

    # Log to audit trail
    audit = AuditLog(
        action=f"DISPUTE_{req.status.upper()}",
        actor_id=str(current_admin.id),
        details={
            "dispute_id": str(dispute.id),
            "booking_id": str(dispute.booking_id),
            "resolution": req.resolution_action,
            "refund_amount": req.refund_amount
        }
    )
    db.add(audit)
    db.commit()

    # Notify person who raised the dispute
    try:
        create_notification(
            db=db,
            user_id=dispute.raised_by_id,
            event_key="dispute_resolved",
            context={},
            notif_type=NotificationType.system,
            override_title=f"Dispute {req.status.title()}",
            override_body=f"Resolution: {req.resolution_action}" + (f" Refund approved: ₹{req.refund_amount}" if req.refund_amount else "")
        )
    except Exception:
        pass

    return {
        "status": "success",
        "message": f"Dispute marked as '{req.status}'.",
        "dispute_id": str(dispute.id)
    }


# ── User Report & Block ───────────────────────────────────────────────

@router.post("/reports", status_code=status.HTTP_201_CREATED)
def report_or_block_user(
    req: UserReportCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Report an inappropriate user or block them from future service interactions."""
    reported_user = db.query(User).filter(User.id == req.reported_user_id).first()
    if not reported_user:
        raise HTTPException(status_code=404, detail="User to report not found.")

    report = UserReportBlock(
        reporter_id=current_user.id,
        reported_user_id=req.reported_user_id,
        report_type=req.report_type,
        details=req.details,
        is_blocked=req.is_blocked,
        status="pending"
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return {
        "status": "success",
        "report_id": str(report.id),
        "message": f"Report submitted for safety review. User has been {'blocked and ' if req.is_blocked else ''}flagged."
    }


@router.get("/reports")
def list_reports(
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Admin/Helpline retrieves user safety reports."""
    reports = db.query(UserReportBlock).order_by(desc(UserReportBlock.created_at)).all()
    return [
        {
            "id": str(r.id),
            "reporter_name": r.reporter.full_name if r.reporter else "User",
            "reporter_phone": r.reporter.phone_number if r.reporter else "N/A",
            "reported_user_name": r.reported_user.full_name if r.reported_user else "User",
            "reported_user_phone": r.reported_user.phone_number if r.reported_user else "N/A",
            "report_type": r.report_type,
            "details": r.details,
            "is_blocked": r.is_blocked,
            "status": r.status,
            "created_at": r.created_at
        }
        for r in reports
    ]


# ── Safety Guidelines (Bilingual) ─────────────────────────────────────

@router.get("/guidelines")
def get_safety_guidelines():
    """Retrieve official Sakthi Seva pre-service and post-service safety protocols."""
    return {
        "pre_service_instructions": {
            "en": [
                "Verify the worker's official Digital ID Card and QR code upon arrival.",
                "Ensure pets and infants are kept in a safe area away from power tools.",
                "Turn off the main power breaker before any electrical service starts.",
                "Confirm the agreed scope of work and base price before work begins."
            ],
            "ta": [
                "தொழிலாளர் வந்தவுடன் அவரின் அதிகாரப்பூர்வ டிஜிட்டல் அடையாள அட்டையை சரிபார்க்கவும்.",
                "மின்கருவிகள் பயன்படுத்தும்போது குழந்தைகள் மற்றும் செல்லப்பிராணிகளை தள்ளி வைக்கவும்.",
                "மின்சார வேலை தொடங்குவதற்கு முன் முதன்மை சுவிட்சை ஆஃப் செய்யவும்.",
                "வேலை தொடங்குவதற்கு முன் சேவை கட்டணத்தை உறுதிப்படுத்திக் கொள்ளவும்."
            ]
        },
        "post_service_instructions": {
            "en": [
                "Inspect the completed work and test water/power fittings with the worker.",
                "Demand a digital tax invoice and payment receipt directly via the Sakthi Seva app.",
                "Do not pay any unauthorized off-platform cash surcharges or tips.",
                "Rate your service honestly to support cooperative guild standards."
            ],
            "ta": [
                "வேலை முடிந்தவுடன் நீர் அல்லது மின் இணைப்புகளை தொழிலாளருடன் சோதித்துப் பார்க்கவும்.",
                "சக்தி சேவா செயலி மூலம் மட்டுமே டிஜிட்டல் ரசீதை பெறவும்.",
                "கூடுதல் கட்டணம் எதையும் ஆஃப்லைனில் செலுத்த வேண்டாம்.",
                "கூட்டுறவு தரத்தை உயர்த்த உங்கள் நேர்மையான மதிப்பீட்டை வழங்கவும்."
            ]
        },
        "emergency_contacts": {
            "helpline_phone": "1800-425-7258 (Toll Free 24/7)",
            "police_emergency": "112 / 100",
            "fire_rescue": "101",
            "medical_emergency": "108"
        }
    }
