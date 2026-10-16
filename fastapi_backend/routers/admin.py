from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
try:
    from database import get_db
    from models import User, WorkerProfile, UserRole, VerificationStatus, AuditLog
    from auth_middleware import require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, WorkerProfile, UserRole, VerificationStatus, AuditLog
    from fastapi_backend.auth_middleware import require_roles

router = APIRouter(prefix="/api/admin", tags=["Admin & Governance"])

@router.get("/workers/pending")
def list_pending_workers(
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db),
):
    """Retrieve list of all workers awaiting cooperative approval."""
    pending = (
        db.query(WorkerProfile)
        .filter(WorkerProfile.verification_status == VerificationStatus.pending)
        .all()
    )

    results = []
    for wp in pending:
        results.append({
            "worker_profile_id": str(wp.id),
            "user_id": str(wp.user_id),
            "full_name": wp.user.full_name,
            "phone_number": wp.user.phone_number,
            "service_categories": wp.service_categories,
            "skills_description": wp.skills_description,
            "experience_years": wp.experience_years,
            "service_area": wp.service_area,
            "certificate_details": wp.certificate_details,
            "profile_photo_url": wp.profile_photo_url,
            "created_at": wp.created_at,
        })
    return results

@router.post("/workers/{worker_id}/approve")
def approve_worker(
    worker_id: uuid.UUID,
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """Approve a worker application and activate them for live service bookings."""
    worker = db.query(WorkerProfile).filter(WorkerProfile.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    worker.verification_status = VerificationStatus.approved
    worker.reviewed_at = datetime.utcnow()

    audit = AuditLog(
        action="WORKER_APPROVED",
        actor_id=current_admin.firebase_uid,
        details={"worker_id": str(worker.id), "user_id": str(worker.user_id)},
    )
    db.add(audit)
    db.commit()

    return {"message": "Worker profile successfully approved and activated.", "status": "approved"}

@router.post("/workers/{worker_id}/reject")
def reject_worker(
    worker_id: uuid.UUID,
    reason: str,
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """Reject a worker application with explicit rationale."""
    worker = db.query(WorkerProfile).filter(WorkerProfile.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    worker.verification_status = VerificationStatus.rejected
    worker.rejection_reason = reason
    worker.reviewed_at = datetime.utcnow()

    audit = AuditLog(
        action="WORKER_REJECTED",
        actor_id=current_admin.firebase_uid,
        details={"worker_id": str(worker.id), "reason": reason},
    )
    db.add(audit)
    db.commit()

    return {"message": "Worker application rejected.", "status": "rejected", "reason": reason}
