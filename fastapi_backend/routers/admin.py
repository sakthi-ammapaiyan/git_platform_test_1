from datetime import datetime
import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

try:
    from database import get_db
    from models import (
        User, WorkerProfile, CustomerProfile, UserRole, VerificationStatus,
        AuditLog, ServiceBooking, Payment, CooperativeSociety, SupportTicket, BookingStatus,
        WorkerSkill, Service, NotificationType
    )
    from auth_middleware import require_roles
    from services.notification_service import create_notification
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, WorkerProfile, CustomerProfile, UserRole, VerificationStatus,
        AuditLog, ServiceBooking, Payment, CooperativeSociety, SupportTicket, BookingStatus,
        WorkerSkill, Service, NotificationType
    )
    from fastapi_backend.auth_middleware import require_roles
    from fastapi_backend.services.notification_service import create_notification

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


# ── Section 10: Worker & Skill Verification Management ────────────────

@router.get("/workers")
def list_all_workers(
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Admin: View all workers, their profile, verified skills and availability status."""
    workers = db.query(User).filter(User.role == UserRole.worker).order_by(desc(User.created_at)).all()
    results = []
    for u in workers:
        wp = u.worker_profile
        skills = db.query(WorkerSkill).filter(WorkerSkill.worker_id == u.id).all()
        results.append({
            "worker_id": str(u.id),
            "worker_profile_id": str(wp.id) if wp else None,
            "full_name": u.full_name,
            "phone_number": u.phone_number,
            "email": u.email,
            "is_active": u.is_active,
            "is_verified": u.is_verified,
            "profession": wp.profession if wp else None,
            "service_categories": wp.service_categories if wp else [],
            "service_area": wp.service_area if wp else None,
            "is_available": wp.is_available if wp else True,
            "average_rating": wp.average_rating if wp else 0.0,
            "total_jobs_completed": wp.total_jobs_completed if wp else 0,
            "skills": [
                {
                    "skill_id": str(s.id),
                    "skill_name": s.skill_name,
                    "service_id": str(s.service_id) if s.service_id else None,
                    "service_name": s.service.name_en if s.service else None,
                    "is_verified": s.is_verified,
                    "verified_at": s.verified_at.isoformat() if s.verified_at else None,
                }
                for s in skills
            ]
        })
    return results


@router.get("/worker-skills")
def list_all_worker_skills(
    status_filter: Optional[str] = None,
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """
    Admin: Worker Skill Verification Section.
    View all worker skills, certificates, assessment records, and verification status.
    """
    query = db.query(WorkerSkill).join(User, WorkerSkill.worker_id == User.id)
    if status_filter:
        query = query.filter(WorkerSkill.verification_status == status_filter.lower())

    skills = query.order_by(desc(WorkerSkill.created_at)).all()
    return [
        {
            "worker_skill_id": str(s.id),
            "worker_id": str(s.worker_id),
            "worker_name": s.worker_user.full_name if s.worker_user else "Unknown Worker",
            "worker_phone": s.worker_user.phone_number if s.worker_user else "",
            "skill_id": str(s.skill_id) if s.skill_id else None,
            "skill_name": s.skill_name,
            "service_id": str(s.service_id) if s.service_id else None,
            "service_name": s.service.name_en if s.service else None,
            "experience_years": s.experience_years,
            "verification_status": getattr(s, "verification_status", "approved" if s.is_verified else "pending"),
            "is_verified": s.is_verified,
            "certificate_url": s.certificate_url,
            "assessment_record": s.assessment_record,
            "verified_by": s.verified_by.full_name if s.verified_by else None,
            "verified_at": s.verified_at.isoformat() if s.verified_at else None,
            "verification_notes": s.verification_notes,
            "created_at": s.created_at.isoformat() if s.created_at else None
        }
        for s in skills
    ]


@router.get("/workers/{worker_id}/skills")
def get_worker_skills(
    worker_id: uuid.UUID,
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Admin: View all individual skills and their verification status for a worker."""
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found.")

    skills = db.query(WorkerSkill).filter(WorkerSkill.worker_id == worker_id).all()
    return [
        {
            "skill_id": str(s.id),
            "skill_name": s.skill_name,
            "service_id": str(s.service_id) if s.service_id else None,
            "service_name": s.service.name_en if s.service else None,
            "experience_years": s.experience_years,
            "verification_status": getattr(s, "verification_status", "approved" if s.is_verified else "pending"),
            "is_verified": s.is_verified,
            "certificate_url": s.certificate_url,
            "assessment_record": s.assessment_record,
            "verified_at": s.verified_at.isoformat() if s.verified_at else None,
            "verification_notes": s.verification_notes,
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s in skills
    ]


@router.post("/workers/{worker_id}/skills/{skill_id}/approve")
def approve_worker_skill(
    worker_id: uuid.UUID,
    skill_id: uuid.UUID,
    notes: Optional[str] = "Skill certificate and assessment verified by admin",
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Admin: Approve an individual skill verification for a worker."""
    skill = db.query(WorkerSkill).filter(
        WorkerSkill.id == skill_id,
        WorkerSkill.worker_id == worker_id
    ).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Worker skill not found.")

    skill.is_verified = True
    skill.verification_status = "approved"
    skill.verified_at = datetime.utcnow()
    skill.verified_by_id = current_admin.id
    skill.verification_notes = notes

    # Synchronize worker profile verified_skills list
    wp = db.query(WorkerProfile).filter(WorkerProfile.user_id == worker_id).first()
    if wp:
        current_skills = list(wp.verified_skills or [])
        if skill.skill_name not in current_skills:
            current_skills.append(skill.skill_name)
            wp.verified_skills = current_skills

    db.commit()

    # Notify worker of approved skill
    try:
        create_notification(
            db=db,
            user_id=worker_id,
            event_key="worker_verification_approved",
            context={"skill_name": skill.skill_name},
            notif_type=NotificationType.verification
        )
    except Exception as e:
        print(f"[Admin Skill Notification Warning] {e}")

    return {
        "status": "success",
        "message": f"Skill '{skill.skill_name}' verified successfully for worker.",
        "skill": {
            "skill_id": str(skill.id),
            "skill_name": skill.skill_name,
            "verification_status": "approved",
            "is_verified": True,
            "verified_at": skill.verified_at.isoformat(),
            "verification_notes": skill.verification_notes
        }
    }


@router.post("/workers/{worker_id}/skills/{skill_id}/reject")
def reject_worker_skill(
    worker_id: uuid.UUID,
    skill_id: uuid.UUID,
    reason: Optional[str] = "Insufficient documentation or invalid assessment",
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Admin: Reject or revoke verification for a worker skill."""
    skill = db.query(WorkerSkill).filter(
        WorkerSkill.id == skill_id,
        WorkerSkill.worker_id == worker_id
    ).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Worker skill not found.")

    skill.is_verified = False
    skill.verification_status = "rejected"
    skill.verification_notes = reason

    # Synchronize worker profile verified_skills list
    wp = db.query(WorkerProfile).filter(WorkerProfile.user_id == worker_id).first()
    if wp and wp.verified_skills:
        wp.verified_skills = [s for s in wp.verified_skills if s.lower() != skill.skill_name.lower()]

    db.commit()

    # Notify worker of rejected skill
    try:
        create_notification(
            db=db,
            user_id=worker_id,
            event_key="worker_verification_rejected",
            context={"skill_name": skill.skill_name, "reason": reason},
            notif_type=NotificationType.verification
        )
    except Exception as e:
        print(f"[Admin Skill Notification Warning] {e}")

    return {
        "skill": {
            "skill_id": str(skill.id),
            "skill_name": skill.skill_name,
            "verification_status": "rejected",
            "is_verified": False,
            "reason": reason
        }
    }


@router.post("/workers/{worker_id}/skills/{skill_id}/suspend")
def suspend_worker_skill(
    worker_id: uuid.UUID,
    skill_id: uuid.UUID,
    reason: Optional[str] = "Skill temporarily suspended due to quality or complaint review",
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """
    Admin: Suspend an invalid or disputed skill without suspending unrelated verified skills.
    e.g. Kavita can have Plumber suspended while Electrician remains active!
    """
    skill = db.query(WorkerSkill).filter(
        WorkerSkill.id == skill_id,
        WorkerSkill.worker_id == worker_id
    ).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Worker skill not found.")

    skill.is_verified = False
    skill.verification_status = "suspended"
    skill.verification_notes = reason

    # Remove suspended skill from active verified list
    wp = db.query(WorkerProfile).filter(WorkerProfile.user_id == worker_id).first()
    if wp and wp.verified_skills:
        wp.verified_skills = [s for s in wp.verified_skills if s.lower() != skill.skill_name.lower()]

    db.commit()

    # Notify worker of skill suspension
    try:
        create_notification(
            db=db,
            user_id=worker_id,
            event_key="worker_skill_suspended",
            context={"skill_name": skill.skill_name, "reason": reason},
            notif_type=NotificationType.verification
        )
    except Exception as e:
        print(f"[Admin Skill Notification Warning] {e}")

    return {
        "status": "success",
        "message": f"Skill '{skill.skill_name}' suspended successfully without affecting other worker skills.",
        "skill": {
            "skill_id": str(skill.id),
            "skill_name": skill.skill_name,
            "verification_status": "suspended",
            "is_verified": False,
            "reason": reason
        }
    }


@router.post("/workers/{worker_id}/skills")
def add_worker_skill(
    worker_id: uuid.UUID,
    skill_name: str = Query(..., description="Name of the skill to add"),
    is_verified: bool = Query(False, description="Whether skill is pre-verified by admin"),
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Admin: Add a new skill to a worker with optional immediate verification."""
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found.")

    wp = worker.worker_profile

    # Find associated service if exists
    svc = db.query(Service).filter(
        (func.lower(Service.category) == skill_name.strip().lower()) |
        (func.lower(Service.name_en) == skill_name.strip().lower())
    ).first()

    existing = db.query(WorkerSkill).filter(
        WorkerSkill.worker_id == worker_id,
        func.lower(WorkerSkill.skill_name) == skill_name.strip().lower()
    ).first()
    if existing:
        existing.is_verified = is_verified
        if is_verified:
            existing.verified_at = datetime.utcnow()
            existing.verified_by_id = current_admin.id
        db.commit()
        return {"status": "success", "message": "Worker skill updated.", "skill_id": str(existing.id)}

    new_skill = WorkerSkill(
        worker_id=worker_id,
        worker_profile_id=wp.id if wp else None,
        service_id=svc.id if svc else None,
        skill_name=skill_name.strip(),
        is_verified=is_verified,
        verified_at=datetime.utcnow() if is_verified else None,
        verified_by_id=current_admin.id if is_verified else None
    )
    db.add(new_skill)

    if is_verified and wp:
        curr = list(wp.verified_skills or [])
        if skill_name not in curr:
            curr.append(skill_name)
            wp.verified_skills = curr

    db.commit()

    # Notify worker of approved skill
    try:
        create_notification(
            db=db,
            user_id=worker_id,
            event_key="worker_verification_approved",
            context={"skill_name": skill.skill_name},
            notif_type=NotificationType.verification
        )
    except Exception as e:
        print(f"[Admin Skill Notification Warning] {e}")

    return {
        "status": "success",
        "message": f"Skill '{skill_name}' added to worker.",
        "skill_id": str(new_skill.id),
        "is_verified": is_verified
    }


# ── User and Worker Management ────────────────────────────────────────

@router.get("/users")
def list_all_users(
    role: Optional[str] = Query(None, description="Filter by customer | worker | admin | helpline"),
    is_active: Optional[bool] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """List all registered platform users with filtering, sorting, and pagination."""
    query = db.query(User)
    if role:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    if search:
        search_pattern = f"%{search.strip().lower()}%"
        query = query.filter(
            (func.lower(User.full_name).like(search_pattern)) |
            (User.phone_number.like(search_pattern)) |
            (func.lower(User.email).like(search_pattern))
        )

    total_count = query.count()
    users = query.order_by(desc(User.created_at)).offset(offset).limit(limit).all()

    items = []
    for u in users:
        worker_info = None
        if u.role == UserRole.worker and u.worker_profile:
            wp = u.worker_profile
            worker_info = {
                "categories": wp.service_categories or [],
                "verification_status": wp.verification_status.value if hasattr(wp.verification_status, 'value') else wp.verification_status,
                "rating": wp.average_rating,
                "jobs_completed": wp.total_jobs_completed,
                "total_earnings": float(wp.total_earnings or 0.0),
                "is_available": wp.is_available
            }

        items.append({
            "id": str(u.id),
            "full_name": u.full_name,
            "phone_number": u.phone_number,
            "email": u.email,
            "role": u.role.value if hasattr(u.role, 'value') else u.role,
            "is_active": u.is_active,
            "is_verified": u.is_verified,
            "worker_profile": worker_info,
            "created_at": u.created_at,
            "last_login_at": u.last_login_at
        })

    return {
        "total": total_count,
        "limit": limit,
        "offset": offset,
        "items": items
    }


@router.put("/users/{user_id}/status")
def toggle_user_status(
    user_id: uuid.UUID,
    is_active: bool = Query(..., description="True to activate, False to suspend"),
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Suspend or re-activate a platform user account."""
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User account not found.")

    if target_user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Cannot modify your own administrator account status.")

    target_user.is_active = is_active
    target_user.updated_at = datetime.utcnow()

    # Invalidate existing JWT tokens if suspended
    if not is_active:
        target_user.token_version = (target_user.token_version or 1) + 1

    action_label = "USER_ACTIVATED" if is_active else "USER_SUSPENDED"
    audit = AuditLog(
        action=action_label,
        actor_id=str(current_admin.id),
        details={"target_user_id": str(target_user.id), "phone": target_user.phone_number, "is_active": is_active}
    )
    db.add(audit)
    db.commit()

    return {
        "status": "success",
        "message": f"User account has been {'activated' if is_active else 'suspended'}.",
        "user_id": str(target_user.id),
        "is_active": is_active
    }


# ── Audit Logs Viewer ─────────────────────────────────────────────────

@router.get("/audit-logs")
def list_audit_logs(
    action: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Retrieve administrative audit trail for governance and security auditing."""
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)

    total = query.count()
    logs = query.order_by(desc(AuditLog.timestamp)).offset(offset).limit(limit).all()

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": [
            {
                "id": str(log.id),
                "action": log.action,
                "actor_id": log.actor_id,
                "details": log.details,
                "timestamp": log.timestamp,
                "created_at": log.timestamp
            }
            for log in logs
        ]
    }


# ── Consolidated Overview ─────────────────────────────────────────────

@router.get("/overview")
def get_admin_overview(
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Aggregate platform KPIs for Admin Command Console."""
    total_users = db.query(User).count()
    total_customers = db.query(User).filter(User.role == UserRole.customer).count()
    total_workers = db.query(User).filter(User.role == UserRole.worker).count()
    pending_workers = db.query(WorkerProfile).filter(WorkerProfile.verification_status == VerificationStatus.pending).count()
    total_bookings = db.query(ServiceBooking).count()
    completed_bookings = db.query(ServiceBooking).filter(ServiceBooking.status == BookingStatus.completed).count()
    emergency_bookings = db.query(ServiceBooking).filter(ServiceBooking.is_emergency == True).count()
    open_tickets = db.query(SupportTicket).filter(SupportTicket.status.in_(["open", "in_progress"])).count()
    critical_tickets = db.query(SupportTicket).filter(SupportTicket.priority == "critical", SupportTicket.status != "closed").count()
    cooperatives_count = db.query(CooperativeSociety).count()
    total_revenue = db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "paid").scalar()

    return {
        "users": {
            "total": total_users,
            "customers": total_customers,
            "workers": total_workers,
            "pending_verifications": pending_workers
        },
        "bookings": {
            "total": total_bookings,
            "completed": completed_bookings,
            "emergency": emergency_bookings
        },
        "helpline": {
            "open_tickets": open_tickets,
            "critical_tickets": critical_tickets
        },
        "cooperatives": {
            "total_societies": cooperatives_count
        },
        "financials": {
            "total_turnover_inr": float(total_revenue or 0.0),
            "platform_commission_inr": round(float(total_revenue or 0.0) * 0.05, 2),
            "welfare_fund_collected_inr": round(float(total_revenue or 0.0) * 0.02, 2)
        }
    }
