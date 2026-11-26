"""
Sakthi Seva – Worker Skill Certificate Verification System Router
Enables workers to upload skill certificates (PDF, PNG, JPG, JPEG, WEBP),
stores documents securely in Firebase / local cloud storage,
allows administrators to review, approve (verify) or reject certificates,
auto-synchronizes verified skills with worker profiles and verified badges,
and provides customer-facing read-only verified certificate inspections.
"""
import os
import re
import uuid
import base64
from datetime import datetime, date, timezone
from typing import Optional, List, Dict, Any, Tuple
from fastapi import APIRouter, Depends, HTTPException, status, Request, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc

try:
    from database import get_db
    from models import (
        User, WorkerProfile, WorkerSkill, Skill, WorkerCertificate,
        StoredFile, AuditLog, UserRole, VerificationStatus, NotificationType, utc_now
    )
    from auth_middleware import get_current_user, require_roles
    from services.firebase_service import (
        upload_file_to_storage, get_file_signed_url, read_file_from_storage
    )
    from services.notification_service import create_notification
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, WorkerProfile, WorkerSkill, Skill, WorkerCertificate,
        StoredFile, AuditLog, UserRole, VerificationStatus, NotificationType, utc_now
    )
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.firebase_service import (
        upload_file_to_storage, get_file_signed_url, read_file_from_storage
    )
    from fastapi_backend.services.notification_service import create_notification

router = APIRouter(prefix="/api/certificates", tags=["Worker Certificate Verification"])

# Allowed MIME and file extensions
ALLOWED_CERT_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_CERT_MIME_TYPES = {
    "application/pdf", "image/jpeg", "image/png", "image/webp", "application/octet-stream"
}
MAX_CERT_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB limit


# ── Standalone Multipart Parser Helper ─────────────────────────────────

def _parse_multipart(body: bytes, content_type_header: str) -> Tuple[Dict[str, str], Dict[str, Dict[str, Any]]]:
    m = re.search(r'boundary=([^;]+)', content_type_header)
    if not m:
        return {}, {}
    boundary_str = m.group(1).strip('"\'')
    boundary_bytes = boundary_str.encode("latin1")
    parts = body.split(b'--' + boundary_bytes)

    form_fields: Dict[str, str] = {}
    files: Dict[str, Dict[str, Any]] = {}

    for part in parts:
        if not part or part == b'--\r\n' or part == b'--' or part.strip() == b'--':
            continue
        if b'\r\n\r\n' not in part:
            continue

        headers_raw, content_raw = part.split(b'\r\n\r\n', 1)
        content_clean = content_raw.rstrip(b'\r\n')
        headers_str = headers_raw.decode("latin1", errors="ignore")

        disp_match = re.search(r'name="([^"]+)"', headers_str)
        if not disp_match:
            continue
        field_name = disp_match.group(1)

        file_match = re.search(r'filename="([^"]+)"', headers_str)
        if file_match:
            filename = file_match.group(1)
            ct_match = re.search(r'Content-Type:\s*([^\r\n]+)', headers_str, re.IGNORECASE)
            file_ct = ct_match.group(1).strip() if ct_match else "application/pdf"
            files[field_name] = {
                "filename": filename,
                "content": content_clean,
                "content_type": file_ct
            }
        else:
            form_fields[field_name] = content_clean.decode("utf-8", errors="ignore")

    return form_fields, files


# ── Pydantic Request/Response Schemas ─────────────────────────────────

class CertificateUploadJSON(BaseModel):
    certificate_name: str = Field(..., min_length=2, max_length=150)
    certificate_id: str = Field(..., min_length=2, max_length=100)
    issuing_organization: str = Field(..., min_length=2, max_length=150)
    skill_name: str = Field(..., min_length=2, max_length=100)
    issue_date: Optional[str] = None
    expiry_date: Optional[str] = None
    filename: Optional[str] = "certificate.pdf"
    content_type: Optional[str] = "application/pdf"
    file_base64: Optional[str] = None
    document_url: Optional[str] = None


class CertificateVerifyRequest(BaseModel):
    admin_notes: Optional[str] = None


class CertificateRejectRequest(BaseModel):
    rejection_reason: str = Field(..., min_length=3, max_length=500)
    admin_notes: Optional[str] = None


def _format_cert_response(cert: WorkerCertificate, worker_user: Optional[User] = None) -> dict:
    w_name = worker_user.full_name if worker_user else (cert.worker.full_name if cert.worker else "Unknown")
    w_phone = worker_user.phone_number if worker_user else (cert.worker.phone_number if cert.worker else "")

    return {
        "id": str(cert.id),
        "worker_id": str(cert.worker_id),
        "worker_name": w_name,
        "worker_phone": w_phone,
        "worker_profile_id": str(cert.worker_profile_id) if cert.worker_profile_id else None,
        "skill_id": str(cert.skill_id) if cert.skill_id else None,
        "skill_name": cert.skill_name,
        "certificate_name": cert.certificate_name,
        "certificate_id": cert.certificate_id,
        "issuing_organization": cert.issuing_organization,
        "issue_date": cert.issue_date.isoformat() if cert.issue_date else None,
        "expiry_date": cert.expiry_date.isoformat() if cert.expiry_date else None,
        "document_url": cert.document_url,
        "file_type": cert.file_type,
        "file_size_bytes": cert.file_size_bytes,
        "status": cert.status,
        "verified_by_id": str(cert.verified_by_id) if cert.verified_by_id else None,
        "verification_date": cert.verification_date.isoformat() if cert.verification_date else None,
        "admin_notes": cert.admin_notes,
        "rejection_reason": cert.rejection_reason,
        "created_at": cert.created_at.isoformat() if cert.created_at else None,
        "updated_at": cert.updated_at.isoformat() if cert.updated_at else None,
    }


# ── 1. Upload Certificate (Worker) ────────────────────────────────────

@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_certificate(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Uploads a worker skill certificate in PDF or image format (JPG, PNG, WEBP).
    Stores document in cloud storage, registers in PostgreSQL with status 'pending'.
    Accepts multipart/form-data or application/json.
    """
    if current_user.role not in [UserRole.worker, UserRole.admin]:
        raise HTTPException(status_code=403, detail="Only registered workers can upload certificates.")

    content_type_header = request.headers.get("content-type", "")
    raw_body = await request.body()

    cert_name = ""
    cert_id = ""
    issuing_org = ""
    skill_name = ""
    issue_date_val = None
    expiry_date_val = None
    filename = "certificate.pdf"
    file_bytes = b""
    content_type = "application/pdf"
    doc_url = None

    if "multipart/form-data" in content_type_header.lower():
        form_fields, files_dict = _parse_multipart(raw_body, content_type_header)
        file_obj = files_dict.get("file") or files_dict.get("certificate") or next(iter(files_dict.values()), None)
        
        cert_name = form_fields.get("certificate_name", "").strip()
        cert_id = form_fields.get("certificate_id", "").strip()
        issuing_org = form_fields.get("issuing_organization", "").strip()
        skill_name = form_fields.get("skill_name", "").strip()
        issue_date_str = form_fields.get("issue_date", "").strip()
        expiry_date_str = form_fields.get("expiry_date", "").strip()

        if file_obj:
            filename = file_obj["filename"]
            file_bytes = file_obj["content"]
            content_type = file_obj["content_type"]

    elif "application/json" in content_type_header.lower():
        import json
        try:
            body_json = json.loads(raw_body.decode("utf-8"))
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid JSON payload.")

        cert_name = body_json.get("certificate_name", "").strip()
        cert_id = body_json.get("certificate_id", "").strip()
        issuing_org = body_json.get("issuing_organization", "").strip()
        skill_name = body_json.get("skill_name", "").strip()
        issue_date_str = body_json.get("issue_date", "")
        expiry_date_str = body_json.get("expiry_date", "")
        filename = body_json.get("filename", "certificate.pdf")
        content_type = body_json.get("content_type", "application/pdf")
        b64 = body_json.get("file_base64", "")
        doc_url = body_json.get("document_url")

        if b64:
            try:
                file_bytes = base64.b64decode(b64)
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid base64 encoding.")
    else:
        raise HTTPException(status_code=400, detail="Unsupported Content-Type. Use multipart/form-data or application/json.")

    # Validation
    if not cert_name or len(cert_name) < 2:
        raise HTTPException(status_code=422, detail="Valid certificate_name is required (min 2 chars).")
    if not cert_id or len(cert_id) < 2:
        raise HTTPException(status_code=422, detail="Valid certificate_id is required (min 2 chars).")
    if not issuing_org or len(issuing_org) < 2:
        raise HTTPException(status_code=422, detail="Valid issuing_organization is required (min 2 chars).")
    if not skill_name or len(skill_name) < 2:
        raise HTTPException(status_code=422, detail="Valid skill_name is required (min 2 chars).")

    # Parse dates if provided
    if issue_date_str:
        try:
            issue_date_val = datetime.strptime(issue_date_str[:10], "%Y-%m-%d").date()
        except ValueError:
            pass

    if expiry_date_str:
        try:
            expiry_date_val = datetime.strptime(expiry_date_str[:10], "%Y-%m-%d").date()
        except ValueError:
            pass

    # Validate file extension and size if bytes are provided
    ext = os.path.splitext(filename.lower())[1]
    if not ext:
        ext = ".pdf" if "pdf" in content_type else ".jpg"

    if ext not in ALLOWED_CERT_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}'. Allowed formats: {', '.join(sorted(ALLOWED_CERT_EXTENSIONS))}"
        )

    if file_bytes:
        file_size = len(file_bytes)
        if file_size > MAX_CERT_SIZE_BYTES:
            raise HTTPException(
                status_code=400,
                detail=f"Certificate document exceeds maximum 10MB limit (Received: {round(file_size / (1024*1024), 2)}MB)"
            )
        if file_size == 0:
            raise HTTPException(status_code=400, detail="Cannot upload an empty file.")

        # Upload file securely to storage
        file_uuid = uuid.uuid4().hex[:12]
        clean_skill = re.sub(r'[^a-zA-Z0-9_-]', '_', skill_name.lower())
        storage_path = f"worker/{current_user.id}/cert_{clean_skill}_{file_uuid}{ext}"

        upload_res = upload_file_to_storage(
            file_bytes=file_bytes,
            storage_path=storage_path,
            content_type=content_type,
            is_private=False,  # Verified certificates can be viewed by customers once approved
            metadata={
                "worker_id": str(current_user.id),
                "file_type": "skill_certificate",
                "certificate_name": cert_name,
                "certificate_id": cert_id,
                "skill_name": skill_name
            }
        )
        doc_url = upload_res.get("download_url") or f"/api/storage/download-by-path?path={storage_path}"

        # Record in StoredFile
        now = utc_now()
        stored_file = StoredFile(
            user_id=current_user.id,
            file_type="skill_certificate",
            category="worker",
            original_filename=filename,
            storage_path=upload_res["storage_path"],
            download_url=doc_url,
            content_type=content_type,
            file_size=file_size,
            is_private=False,
            is_active=True,
            metadata_json={
                "certificate_name": cert_name,
                "certificate_id": cert_id,
                "skill_name": skill_name,
                "storage_provider": upload_res.get("storage_provider", "firebase"),
                "upload_timestamp": now.isoformat()
            },
            created_at=now,
            updated_at=now
        )
        db.add(stored_file)
    elif not doc_url:
        raise HTTPException(status_code=400, detail="Either certificate file or valid document_url must be provided.")
    else:
        file_size = 0

    # Locate worker profile
    worker_profile = db.query(WorkerProfile).filter(WorkerProfile.user_id == current_user.id).first()
    worker_profile_id = worker_profile.id if worker_profile else None

    # Locate skill in canonical catalog
    skill = db.query(Skill).filter(Skill.skill_name.ilike(skill_name)).first()
    skill_id = skill.id if skill else None

    # Create WorkerCertificate record in PostgreSQL
    new_cert = WorkerCertificate(
        worker_id=current_user.id,
        worker_profile_id=worker_profile_id,
        skill_id=skill_id,
        skill_name=skill_name,
        certificate_name=cert_name,
        certificate_id=cert_id,
        issuing_organization=issuing_org,
        issue_date=issue_date_val,
        expiry_date=expiry_date_val,
        document_url=doc_url,
        file_type=content_type,
        file_size_bytes=file_size if file_bytes else None,
        status="pending",
        created_at=utc_now(),
        updated_at=utc_now()
    )
    db.add(new_cert)

    # Link / update worker_skills record if exists, or create a pending worker skill
    existing_ws = db.query(WorkerSkill).filter(
        WorkerSkill.worker_id == current_user.id,
        WorkerSkill.skill_name.ilike(skill_name)
    ).first()

    if existing_ws:
        existing_ws.certificate_url = doc_url
        if existing_ws.verification_status != "approved":
            existing_ws.verification_status = "pending"
    else:
        new_ws = WorkerSkill(
            worker_id=current_user.id,
            worker_profile_id=worker_profile_id,
            skill_id=skill_id,
            skill_name=skill_name,
            verification_status="pending",
            is_verified=False,
            certificate_url=doc_url,
            created_at=utc_now()
        )
        db.add(new_ws)

    # Audit log
    audit = AuditLog(
        action="CERTIFICATE_UPLOADED",
        actor_id=str(current_user.id),
        details={
            "certificate_name": cert_name,
            "certificate_id": cert_id,
            "skill_name": skill_name,
            "status": "pending"
        },
        timestamp=utc_now()
    )
    db.add(audit)
    db.commit()
    db.refresh(new_cert)

    return {
        "success": True,
        "message": "Skill certificate uploaded successfully. Pending administrator verification.",
        "certificate": _format_cert_response(new_cert, current_user)
    }


# ── 2. Get My Certificates (Worker) ───────────────────────────────────

@router.get("/my-certificates")
def get_my_certificates(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns all skill certificates uploaded by the currently authenticated worker,
    including current verification status (pending, verified, rejected).
    """
    certs = (
        db.query(WorkerCertificate)
        .filter(WorkerCertificate.worker_id == current_user.id)
        .order_by(desc(WorkerCertificate.created_at))
        .all()
    )

    verified_count = sum(1 for c in certs if c.status == "verified")
    pending_count = sum(1 for c in certs if c.status == "pending")
    rejected_count = sum(1 for c in certs if c.status == "rejected")

    return {
        "total_certificates": len(certs),
        "verified_count": verified_count,
        "pending_count": pending_count,
        "rejected_count": rejected_count,
        "has_verified_badge": verified_count > 0,
        "certificates": [_format_cert_response(c, current_user) for c in certs]
    }


# ── 3. List All Certificates for Admin Review (Admin Only) ────────────

@router.get("/admin/all")
def list_certificates_for_admin(
    status_filter: Optional[str] = Query(None, alias="status"),
    skill_filter: Optional[str] = Query(None, alias="skill_name"),
    worker_id: Optional[uuid.UUID] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """
    Administrator endpoint to view and filter all worker certificates across the platform.
    Filters by status ('pending', 'verified', 'rejected'), skill name, or worker.
    """
    query = db.query(WorkerCertificate)

    if status_filter:
        clean_status = status_filter.lower().strip()
        query = query.filter(WorkerCertificate.status == clean_status)

    if skill_filter:
        query = query.filter(WorkerCertificate.skill_name.ilike(f"%{skill_filter.strip()}%"))

    if worker_id:
        query = query.filter(WorkerCertificate.worker_id == worker_id)

    total = query.count()
    certs = query.order_by(desc(WorkerCertificate.created_at)).offset(offset).limit(limit).all()

    # Preload workers for efficiency
    worker_ids = {c.worker_id for c in certs}
    workers = {w.id: w for w in db.query(User).filter(User.id.in_(worker_ids)).all()} if worker_ids else {}

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "certificates": [_format_cert_response(c, workers.get(c.worker_id)) for c in certs]
    }


# ── 4. Verify / Approve Certificate (Admin Only) ──────────────────────

@router.put("/admin/{certificate_id}/verify")
def verify_certificate_by_admin(
    certificate_id: uuid.UUID,
    payload: CertificateVerifyRequest,
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """
    Authorized Administrator approval for a worker's skill certificate.
    1. Sets certificate status to 'verified', updates verification date and admin notes.
    2. Activates and approves the corresponding WorkerSkill.
    3. Adds skill to worker profile's verified_skills JSON list.
    4. Marks worker profile as verified.
    5. Issues in-app notification to the worker.
    6. Logs audit trail.
    """
    cert = db.query(WorkerCertificate).filter(WorkerCertificate.id == certificate_id).first()
    if not cert:
        raise HTTPException(status_code=404, detail="Certificate not found.")

    now = utc_now()
    cert.status = "verified"
    cert.verification_date = now
    cert.verified_by_id = current_admin.id
    if payload.admin_notes:
        cert.admin_notes = payload.admin_notes
    cert.rejection_reason = None
    cert.updated_at = now

    # Synchronize WorkerSkill
    worker_skill = db.query(WorkerSkill).filter(
        WorkerSkill.worker_id == cert.worker_id,
        WorkerSkill.skill_name.ilike(cert.skill_name)
    ).first()

    if not worker_skill:
        worker_skill = WorkerSkill(
            worker_id=cert.worker_id,
            worker_profile_id=cert.worker_profile_id,
            skill_id=cert.skill_id,
            skill_name=cert.skill_name,
            verification_status="approved",
            is_verified=True,
            certificate_url=cert.document_url,
            verified_by_id=current_admin.id,
            verified_at=now,
            verification_notes=payload.admin_notes or "Verified via Skill Certificate",
            created_at=now
        )
        db.add(worker_skill)
    else:
        worker_skill.verification_status = "approved"
        worker_skill.is_verified = True
        worker_skill.certificate_url = cert.document_url
        worker_skill.verified_by_id = current_admin.id
        worker_skill.verified_at = now
        if payload.admin_notes:
            worker_skill.verification_notes = payload.admin_notes

    # Synchronize WorkerProfile
    worker_profile = db.query(WorkerProfile).filter(WorkerProfile.user_id == cert.worker_id).first()
    if worker_profile:
        # Add to verified_skills list if not present
        current_verified = worker_profile.verified_skills or []
        if isinstance(current_verified, list):
            if cert.skill_name not in current_verified:
                current_verified.append(cert.skill_name)
        else:
            current_verified = [cert.skill_name]
        worker_profile.verified_skills = current_verified
        worker_profile.verification_status = VerificationStatus.approved
        worker_profile.reviewed_at = now

    # Also ensure user account is active/verified
    worker_user = db.query(User).filter(User.id == cert.worker_id).first()
    if worker_user:
        worker_user.is_verified = True

    # Audit log
    audit = AuditLog(
        action="CERTIFICATE_VERIFIED",
        actor_id=str(current_admin.id),
        details={
            "certificate_id": str(cert.id),
            "worker_id": str(cert.worker_id),
            "skill_name": cert.skill_name,
            "certificate_name": cert.certificate_name,
            "admin_notes": payload.admin_notes
        },
        timestamp=now
    )
    db.add(audit)

    # In-app and Push Notification to Worker
    try:
        create_notification(
            db=db,
            user_id=cert.worker_id,
            event_key="certificate_verified",
            context={"skill_name": cert.skill_name, "certificate_name": cert.certificate_name},
            notif_type=NotificationType.verification,
            override_title="Skill Certificate Verified!",
            override_body=f"Congratulations! Your certificate '{cert.certificate_name}' for skill '{cert.skill_name}' has been verified and approved by the cooperative administrator."
        )
    except Exception as e:
        print(f"[Certificate Notification Warning] {e}")

    db.commit()
    db.refresh(cert)

    return {
        "success": True,
        "message": f"Certificate '{cert.certificate_name}' successfully verified. Worker skill '{cert.skill_name}' approved.",
        "certificate": _format_cert_response(cert, worker_user)
    }


# ── 5. Reject Certificate (Admin Only) ────────────────────────────────

@router.put("/admin/{certificate_id}/reject")
def reject_certificate_by_admin(
    certificate_id: uuid.UUID,
    payload: CertificateRejectRequest,
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """
    Authorized Administrator rejection for a worker's skill certificate.
    Sets status to 'rejected', records mandatory rejection reason, and notifies worker.
    """
    cert = db.query(WorkerCertificate).filter(WorkerCertificate.id == certificate_id).first()
    if not cert:
        raise HTTPException(status_code=404, detail="Certificate not found.")

    now = utc_now()
    cert.status = "rejected"
    cert.rejection_reason = payload.rejection_reason
    cert.admin_notes = payload.admin_notes
    cert.verified_by_id = current_admin.id
    cert.updated_at = now

    # Update corresponding WorkerSkill if exists
    worker_skill = db.query(WorkerSkill).filter(
        WorkerSkill.worker_id == cert.worker_id,
        WorkerSkill.skill_name.ilike(cert.skill_name)
    ).first()
    if worker_skill and worker_skill.verification_status != "approved":
        worker_skill.verification_status = "rejected"
        worker_skill.verification_notes = payload.rejection_reason

    # Audit log
    audit = AuditLog(
        action="CERTIFICATE_REJECTED",
        actor_id=str(current_admin.id),
        details={
            "certificate_id": str(cert.id),
            "worker_id": str(cert.worker_id),
            "skill_name": cert.skill_name,
            "rejection_reason": payload.rejection_reason
        },
        timestamp=now
    )
    db.add(audit)

    # In-app and Push Notification to Worker
    worker_user = db.query(User).filter(User.id == cert.worker_id).first()
    try:
        create_notification(
            db=db,
            user_id=cert.worker_id,
            event_key="certificate_rejected",
            context={"skill_name": cert.skill_name, "certificate_name": cert.certificate_name, "reason": payload.rejection_reason},
            notif_type=NotificationType.verification,
            override_title="Skill Certificate Review Update",
            override_body=f"Your certificate '{cert.certificate_name}' for '{cert.skill_name}' was not approved. Reason: {payload.rejection_reason}. You may re-upload a clear certificate."
        )
    except Exception as e:
        print(f"[Certificate Notification Warning] {e}")

    db.commit()
    db.refresh(cert)

    return {
        "success": True,
        "message": f"Certificate '{cert.certificate_name}' marked as rejected.",
        "certificate": _format_cert_response(cert, worker_user)
    }


# ── 6. Customer-Facing Worker Approved Certificates (Public / Read-Only) ─

@router.get("/worker/{worker_id}")
def get_worker_approved_certificates(
    worker_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """
    Public customer-facing endpoint to inspect a worker's approved skill certificates.
    STRICT SECURITY RULES:
    1. Returns ONLY certificates with status == 'verified'.
    2. Excludes pending, rejected, and administrative private notes.
    3. Read-only; customers cannot alter certificate data.
    4. Displays 'Verified' badge information if at least 1 certificate is verified.
    """
    worker_user = db.query(User).filter(User.id == worker_id).first()
    if not worker_user:
        raise HTTPException(status_code=404, detail="Worker not found.")

    worker_profile = db.query(WorkerProfile).filter(WorkerProfile.user_id == worker_id).first()

    # Query strictly verified certificates only
    verified_certs = (
        db.query(WorkerCertificate)
        .filter(
            WorkerCertificate.worker_id == worker_id,
            WorkerCertificate.status == "verified"
        )
        .order_by(desc(WorkerCertificate.verification_date))
        .all()
    )

    certs_output = [
        {
            "id": str(c.id),
            "certificate_name": c.certificate_name,
            "certificate_id": c.certificate_id,
            "issuing_organization": c.issuing_organization,
            "skill_name": c.skill_name,
            "issue_date": c.issue_date.isoformat() if c.issue_date else None,
            "expiry_date": c.expiry_date.isoformat() if c.expiry_date else None,
            "verification_date": c.verification_date.isoformat() if c.verification_date else None,
            "status": "verified",
            "document_url": c.document_url,
            "file_type": c.file_type,
        }
        for c in verified_certs
    ]

    has_badge = (
        len(verified_certs) > 0
        or (worker_profile and worker_profile.verification_status == VerificationStatus.approved)
        or (worker_user and worker_user.is_verified)
    )

    return {
        "worker_id": str(worker_id),
        "worker_name": worker_user.full_name,
        "profession": worker_profile.profession if worker_profile else None,
        "has_verified_badge": bool(has_badge),
        "verified_certificates_count": len(certs_output),
        "verified_skills": worker_profile.verified_skills if worker_profile else [],
        "certificates": certs_output
    }


# ── 7. Single Certificate Detail View ─────────────────────────────────

@router.get("/{certificate_id}")
def get_certificate_detail(
    certificate_id: uuid.UUID,
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Inspects a single certificate by ID.
    - Workers can inspect their own certificates regardless of status.
    - Admins can inspect any certificate.
    - Customers can only inspect verified certificates.
    """
    cert = db.query(WorkerCertificate).filter(WorkerCertificate.id == certificate_id).first()
    if not cert:
        raise HTTPException(status_code=404, detail="Certificate not found.")

    # Access control
    if current_user:
        if current_user.role == UserRole.admin or cert.worker_id == current_user.id:
            return _format_cert_response(cert)

    # For customers or others: must be verified
    if cert.status != "verified":
        raise HTTPException(status_code=403, detail="Access denied. Only verified certificates are publicly viewable.")

    return {
        "id": str(cert.id),
        "worker_id": str(cert.worker_id),
        "skill_name": cert.skill_name,
        "certificate_name": cert.certificate_name,
        "certificate_id": cert.certificate_id,
        "issuing_organization": cert.issuing_organization,
        "issue_date": cert.issue_date.isoformat() if cert.issue_date else None,
        "expiry_date": cert.expiry_date.isoformat() if cert.expiry_date else None,
        "document_url": cert.document_url,
        "file_type": cert.file_type,
        "status": "verified",
        "verification_date": cert.verification_date.isoformat() if cert.verification_date else None,
    }
