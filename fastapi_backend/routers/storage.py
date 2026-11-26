"""
Sakthi Seva – Storage & File Management Router
Handles authenticated uploads to Firebase Storage, file type & size validation,
unique path generation, access control, metadata persistence in PostgreSQL,
signed download URLs, and audit logging.
Zero external dependency: supports multipart/form-data, JSON base64, and binary streams natively.
"""
import os
import re
import uuid
import base64
import mimetypes
from datetime import datetime
from typing import Optional, List, Dict, Any, Tuple
from fastapi import APIRouter, Depends, HTTPException, status, Request, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc

try:
    from database import get_db
    from models import StoredFile, User, UserRole, AuditLog
    from auth_middleware import get_current_user, require_roles
    from services.firebase_service import (
        upload_file_to_storage, get_file_signed_url,
        read_file_from_storage, delete_file_from_storage
    )
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import StoredFile, User, UserRole, AuditLog
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.firebase_service import (
        upload_file_to_storage, get_file_signed_url,
        read_file_from_storage, delete_file_from_storage
    )

router = APIRouter(prefix="/api/storage", tags=["Storage & Documents"])

# File validation constraints
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB limit
ALLOWED_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".webp", ".pdf", ".doc", ".docx", ".mp4"
}
ALLOWED_MIME_TYPES = {
    "image/jpeg", "image/png", "image/webp",
    "application/pdf", "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "video/mp4", "application/octet-stream"
}

ALLOWED_CATEGORIES = {"worker", "customer", "admin", "helpline", "public"}
ALLOWED_FILE_TYPES = {
    "profile_photo", "skill_certificate", "assessment_doc",
    "identity_doc", "service_photo", "complaint_attachment",
    "training_material", "announcement_doc", "other"
}


# ── Standalone Multipart Parser (Stdlib Python - No python-multipart required) ──

def parse_raw_multipart(body: bytes, content_type: str) -> Tuple[Dict[str, str], Dict[str, Dict[str, Any]]]:
    """
    Parses multipart/form-data natively from raw bytes using boundary delimiter.
    """
    m = re.search(r'boundary=([^;]+)', content_type)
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
            file_ct = ct_match.group(1).strip() if ct_match else "application/octet-stream"
            files[field_name] = {
                "filename": filename,
                "content": content_clean,
                "content_type": file_ct
            }
        else:
            form_fields[field_name] = content_clean.decode("utf-8", errors="ignore")

    return form_fields, files


# ── Upload File Endpoint ───────────────────────────────────────────────

@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_file(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Uploads a file to Firebase Storage with type & size validation, role enforcement,
    and PostgreSQL metadata tracking.
    Accepts multipart/form-data or application/json payloads.
    """
    content_type_header = request.headers.get("content-type", "")
    raw_body = await request.body()

    original_name = None
    file_bytes = b""
    content_type = "application/octet-stream"
    file_type = "profile_photo"
    category = "customer" if current_user.role == UserRole.customer else "worker"
    is_private = True

    # 1. Parse payload based on Content-Type
    if "multipart/form-data" in content_type_header.lower():
        form_fields, files_dict = parse_raw_multipart(raw_body, content_type_header)
        file_obj = files_dict.get("file") or next(iter(files_dict.values()), None)
        if not file_obj:
            raise HTTPException(status_code=400, detail="No file found in multipart upload.")

        original_name = file_obj["filename"]
        file_bytes = file_obj["content"]
        content_type = file_obj["content_type"]
        file_type = form_fields.get("file_type", file_type)
        category = form_fields.get("category", category)
        is_private = form_fields.get("is_private", "true").lower() in ["true", "1", "yes"]

    elif "application/json" in content_type_header.lower():
        try:
            import json
            json_data = json.loads(raw_body.decode("utf-8"))
            original_name = json_data.get("filename", "uploaded_document")
            b64_content = json_data.get("content_base64", "")
            file_bytes = base64.b64decode(b64_content) if b64_content else b""
            content_type = json_data.get("content_type", "application/octet-stream")
            file_type = json_data.get("file_type", file_type)
            category = json_data.get("category", category)
            is_private = bool(json_data.get("is_private", True))
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid JSON file upload payload: {e}")
    else:
        # Raw binary upload with headers
        original_name = request.headers.get("X-Filename", "uploaded_file.bin")
        file_bytes = raw_body
        content_type = content_type_header or "application/octet-stream"
        file_type = request.query_params.get("file_type", file_type)
        category = request.query_params.get("category", category)
        is_private = request.query_params.get("is_private", "true").lower() == "true"

    return process_file_upload(
        file_bytes=file_bytes,
        original_name=original_name,
        content_type=content_type,
        file_type=file_type,
        category=category,
        is_private=is_private,
        current_user=current_user,
        db=db,
    )


def process_file_upload(
    file_bytes: bytes,
    original_name: Optional[str],
    content_type: str,
    file_type: str,
    category: str,
    is_private: bool,
    current_user: User,
    db: Session,
) -> dict:
    clean_cat = category.lower().strip()
    if clean_cat not in ALLOWED_CATEGORIES:
        clean_cat = "customer" if current_user.role == UserRole.customer else "worker"

    clean_type = file_type.lower().strip()
    if clean_type not in ALLOWED_FILE_TYPES:
        clean_type = "other"

    # Enforce role restrictions: Only admin can upload to admin category
    if clean_cat == "admin" and current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Only admins can upload to admin category.")

    # 2. Validate file extension
    original_name = original_name or "uploaded_file"
    _, ext = os.path.splitext(original_name.lower())
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension '{ext}'. Allowed extensions: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )

    # 3. Read contents and validate size
    file_size = len(file_bytes)
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds maximum allowed size of 10MB (Received: {round(file_size / (1024*1024), 2)}MB)"
        )
    if file_size == 0:
        raise HTTPException(status_code=400, detail="Cannot upload empty file.")

    # 4. Generate unique, role-partitioned storage path
    file_uuid = uuid.uuid4().hex[:12]
    storage_path = f"{clean_cat}/{current_user.id}/{clean_type}_{file_uuid}{ext}"

    # Profile photos can be configured as public for display
    effective_private = is_private
    if clean_type == "profile_photo" and not is_private:
        effective_private = False

    # 5. Upload via Firebase Admin SDK
    upload_res = upload_file_to_storage(
        file_bytes=file_bytes,
        storage_path=storage_path,
        content_type=content_type,
        is_private=effective_private,
        metadata={
            "user_id": str(current_user.id),
            "file_type": clean_type,
            "original_filename": original_name,
            "category": clean_cat
        }
    )

    # 6. Save metadata record in PostgreSQL
    now = datetime.utcnow()
    stored = StoredFile(
        user_id=current_user.id,
        file_type=clean_type,
        category=clean_cat,
        original_filename=original_name,
        storage_path=upload_res["storage_path"],
        download_url=upload_res.get("download_url"),
        content_type=content_type,
        file_size=file_size,
        is_private=effective_private,
        is_active=True,
        metadata_json={
            "storage_provider": upload_res.get("storage_provider", "firebase"),
            "uploaded_by_role": current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role),
            "upload_timestamp": now.isoformat()
        },
        created_at=now,
        updated_at=now
    )
    db.add(stored)

    # 7. Audit log record
    audit = AuditLog(
        action=f"FILE_UPLOAD_{clean_type.upper()}",
        actor_id=str(current_user.id),
        details={
            "storage_path": storage_path,
            "original_filename": original_name,
            "file_size": file_size,
            "is_private": effective_private
        }
    )
    db.add(audit)
    db.commit()
    db.refresh(stored)

    return {
        "success": True,
        "message": "File uploaded successfully.",
        "file_id": str(stored.id),
        "storage_path": stored.storage_path,
        "download_url": stored.download_url,
        "original_filename": stored.original_filename,
        "file_type": stored.file_type,
        "category": stored.category,
        "file_size": stored.file_size,
        "is_private": stored.is_private,
        "created_at": stored.created_at
    }


# ── List Files Endpoint ────────────────────────────────────────────────

@router.get("/files")
def list_files(
    category_filter: Optional[str] = Query(None),
    file_type_filter: Optional[str] = Query(None),
    limit: int = Query(50, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists files. Admin and Helpline can view all files; workers/customers see their own files.
    """
    query = db.query(StoredFile).filter(StoredFile.is_active == True)

    if current_user.role not in [UserRole.admin, UserRole.helpline]:
        query = query.filter(StoredFile.user_id == current_user.id)

    if category_filter:
        query = query.filter(StoredFile.category == category_filter.lower().strip())
    if file_type_filter:
        query = query.filter(StoredFile.file_type == file_type_filter.lower().strip())

    files = query.order_by(desc(StoredFile.created_at)).offset(offset).limit(limit).all()

    return [
        {
            "id": str(f.id),
            "user_id": str(f.user_id),
            "original_filename": f.original_filename,
            "file_type": f.file_type,
            "category": f.category,
            "storage_path": f.storage_path,
            "download_url": f.download_url,
            "content_type": f.content_type,
            "file_size": f.file_size,
            "is_private": f.is_private,
            "created_at": f.created_at
        }
        for f in files
    ]


# ── Get File Metadata & Signed URL ─────────────────────────────────────

@router.get("/files/{file_id}")
def get_file_details(
    file_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves file metadata and generates an active signed URL.
    Enforces authorization: Admin/Helpline can access all, users can only access their own.
    """
    record = db.query(StoredFile).filter(
        StoredFile.id == file_id,
        StoredFile.is_active == True
    ).first()
    if not record:
        raise HTTPException(status_code=404, detail="File not found.")

    is_owner = str(record.user_id) == str(current_user.id)
    is_privileged = current_user.role in [UserRole.admin, UserRole.helpline]
    if not is_owner and not is_privileged and record.is_private:
        raise HTTPException(status_code=403, detail="You are not authorized to access this private file.")

    active_url = get_file_signed_url(record.storage_path, expiration_minutes=60)

    return {
        "id": str(record.id),
        "user_id": str(record.user_id),
        "original_filename": record.original_filename,
        "file_type": record.file_type,
        "category": record.category,
        "storage_path": record.storage_path,
        "signed_url": active_url,
        "content_type": record.content_type,
        "file_size": record.file_size,
        "is_private": record.is_private,
        "created_at": record.created_at
    }


# ── Authenticated Download Stream ──────────────────────────────────────

@router.get("/download/{file_id}")
def download_file(
    file_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Streams the file content to an authorized caller.
    Validates ownership and admin permissions.
    """
    record = db.query(StoredFile).filter(
        StoredFile.id == file_id,
        StoredFile.is_active == True
    ).first()
    if not record:
        raise HTTPException(status_code=404, detail="File not found.")

    is_owner = str(record.user_id) == str(current_user.id)
    is_privileged = current_user.role in [UserRole.admin, UserRole.helpline]
    if not is_owner and not is_privileged and record.is_private:
        raise HTTPException(status_code=403, detail="Access denied for private document.")

    file_result = read_file_from_storage(record.storage_path)
    if not file_result:
        raise HTTPException(status_code=404, detail="File content not found in storage.")

    data_bytes, mime = file_result
    return Response(
        content=data_bytes,
        media_type=mime,
        headers={
            "Content-Disposition": f"inline; filename=\"{record.original_filename}\"",
            "Cache-Control": "private, max-age=3600"
        }
    )


@router.get("/download-by-path")
def download_by_path(
    path: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Direct proxy download by storage path with authorization check.
    """
    record = db.query(StoredFile).filter(
        StoredFile.storage_path == path,
        StoredFile.is_active == True
    ).first()

    if record:
        is_owner = str(record.user_id) == str(current_user.id)
        is_privileged = current_user.role in [UserRole.admin, UserRole.helpline]
        if not is_owner and not is_privileged and record.is_private:
            raise HTTPException(status_code=403, detail="Access denied for private document.")

    file_result = read_file_from_storage(path)
    if not file_result:
        raise HTTPException(status_code=404, detail="File content not found.")

    data_bytes, mime = file_result
    filename = os.path.basename(path)
    return Response(
        content=data_bytes,
        media_type=mime,
        headers={"Content-Disposition": f"inline; filename=\"{filename}\""}
    )


# ── Delete File Endpoint ───────────────────────────────────────────────

@router.delete("/files/{file_id}")
def delete_file(
    file_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Soft-deactivates file in database, removes blob from Firebase Storage,
    and logs an audit trail record.
    """
    record = db.query(StoredFile).filter(
        StoredFile.id == file_id,
        StoredFile.is_active == True
    ).first()
    if not record:
        raise HTTPException(status_code=404, detail="File not found.")

    is_owner = str(record.user_id) == str(current_user.id)
    is_admin = current_user.role == UserRole.admin
    if not is_owner and not is_admin:
        raise HTTPException(status_code=403, detail="You can only delete your own documents.")

    # Soft deactivate in DB
    record.is_active = False
    record.updated_at = datetime.utcnow()

    # Attempt physical deletion from storage
    delete_file_from_storage(record.storage_path)

    # Log audit event
    audit = AuditLog(
        action="FILE_DELETE",
        actor_id=str(current_user.id),
        details={"file_id": str(file_id), "storage_path": record.storage_path}
    )
    db.add(audit)
    db.commit()

    return {"success": True, "message": "File deleted successfully.", "file_id": str(file_id)}
