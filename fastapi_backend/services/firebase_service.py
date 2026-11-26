"""
Sakthi Seva – Firebase Service Integration
Firebase Cloud Messaging (FCM) & Firebase Storage via Firebase Admin SDK.
Target Project: gig-service-51eaf
Bucket: gig-service-51eaf.appspot.com
"""
import os
import io
import json
import logging
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional, Tuple

import firebase_admin
from firebase_admin import credentials, messaging, storage

logger = logging.getLogger("sakthi_seva.firebase")

PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "gig-service-51eaf")
STORAGE_BUCKET = os.getenv("FIREBASE_STORAGE_BUCKET", f"{PROJECT_ID}.appspot.com")
CREDENTIALS_PATH = os.getenv("FIREBASE_CREDENTIALS_PATH", "serviceAccountKey.json")

# Local storage fallback directory
UPLOADS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)

_firebase_app: Optional[firebase_admin.App] = None
_is_connected: bool = False
_connection_mode: str = "offline_simulated"


def init_firebase_admin() -> Tuple[bool, str]:
    """
    Initializes the Firebase Admin SDK securely.
    Checks credentials file, environment variables, or falls back to simulated offline mode.
    """
    global _firebase_app, _is_connected, _connection_mode

    if _firebase_app is not None:
        return _is_connected, _connection_mode

    # Check if default app already initialized
    try:
        _firebase_app = firebase_admin.get_app()
        _is_connected = True
        _connection_mode = "connected"
        return True, _connection_mode
    except ValueError:
        pass

    # 1. Check for service account JSON file
    cred = None
    cred_path_candidates = [
        CREDENTIALS_PATH,
        os.path.join(os.path.dirname(os.path.dirname(__file__)), "serviceAccountKey.json"),
        os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "serviceAccountKey.json"),
    ]
    for p in cred_path_candidates:
        if p and os.path.isfile(p):
            try:
                cred = credentials.Certificate(p)
                logger.info(f"[Firebase Admin] Loading credentials from file: {p}")
                break
            except Exception as e:
                logger.warning(f"[Firebase Admin] Failed reading credential file {p}: {e}")

    # 2. Check for environment credentials (e.g. CI/CD or cloud container)
    if not cred:
        client_email = os.getenv("FIREBASE_CLIENT_EMAIL")
        private_key = os.getenv("FIREBASE_PRIVATE_KEY")
        if client_email and private_key:
            try:
                clean_pk = private_key.replace("\\n", "\n")
                cred_dict = {
                    "type": "service_account",
                    "project_id": PROJECT_ID,
                    "client_email": client_email,
                    "private_key": clean_pk,
                }
                cred = credentials.Certificate(cred_dict)
                logger.info(f"[Firebase Admin] Loaded credentials from environment variables for {PROJECT_ID}")
            except Exception as e:
                logger.warning(f"[Firebase Admin] Failed parsing environment credentials: {e}")

    # 3. Initialize App or Graceful Fallback
    if cred:
        try:
            _firebase_app = firebase_admin.initialize_app(cred, {
                "projectId": PROJECT_ID,
                "storageBucket": STORAGE_BUCKET,
            })
            _is_connected = True
            _connection_mode = "connected"
            logger.info(f"[Firebase Admin SDK] Successfully initialized for project: {PROJECT_ID} (Bucket: {STORAGE_BUCKET})")
            return True, _connection_mode
        except Exception as e:
            logger.error(f"[Firebase Admin Init Error] {e}")

    # Fallback to simulated offline development mode
    _is_connected = False
    _connection_mode = "offline_simulated"
    logger.info(
        f"[Firebase Admin] Running in offline simulated mode for project {PROJECT_ID}. "
        "Push notifications and uploads will be logged and processed with local fallback storage."
    )
    return False, _connection_mode


# Attempt early initialization
init_firebase_admin()


# ── Firebase Cloud Messaging (FCM) ───────────────────────────────────

def send_fcm_multicast(
    tokens: List[str],
    title: str,
    body: str,
    data: Optional[Dict[str, Any]] = None,
    click_action: Optional[str] = None
) -> Dict[str, Any]:
    """
    Sends FCM push notifications to a list of device tokens using Firebase Admin SDK.
    Handles invalid/unregistered tokens and returns them for database deactivation.
    """
    if not tokens:
        return {
            "success": True,
            "total_tokens": 0,
            "success_count": 0,
            "failure_count": 0,
            "invalid_tokens": [],
            "mode": _connection_mode
        }

    # Format data payload strings
    clean_data = {}
    if data:
        for k, v in data.items():
            clean_data[str(k)] = str(v)
    if click_action:
        clean_data["click_action"] = click_action

    connected, mode = init_firebase_admin()

    if not connected or _firebase_app is None:
        # Simulated push delivery for offline testing and development
        logger.info(
            f"[FCM Simulated Push] Sent to {len(tokens)} token(s) | Title: '{title}' | Body: '{body}'"
        )
        return {
            "success": True,
            "total_tokens": len(tokens),
            "success_count": len(tokens),
            "failure_count": 0,
            "invalid_tokens": [],
            "mode": "offline_simulated",
            "message": "Simulated delivery successful"
        }

    invalid_tokens = []
    success_count = 0
    failure_count = 0

    try:
        # Build multicast message
        message = messaging.MulticastMessage(
            tokens=tokens,
            notification=messaging.Notification(
                title=title,
                body=body
            ),
            data=clean_data,
            webpush=messaging.WebpushConfig(
                notification=messaging.WebpushNotification(
                    title=title,
                    body=body,
                    icon="/favicon.ico",
                ),
                fcm_options=messaging.WebpushFCMOptions(
                    link=click_action or "/"
                )
            ),
            android=messaging.AndroidConfig(
                priority="high",
                notification=messaging.AndroidNotification(
                    title=title,
                    body=body,
                    sound="default",
                    click_action=click_action or "FLUTTER_NOTIFICATION_CLICK"
                )
            )
        )

        response = messaging.send_multicast(message)
        success_count = response.success_count
        failure_count = response.failure_count

        # Inspect failed tokens to catch unregistered or invalid tokens
        for idx, resp in enumerate(response.responses):
            if not resp.success:
                token = tokens[idx]
                err_code = getattr(resp.exception, "code", str(resp.exception))
                logger.warning(f"[FCM Delivery Fail] Token {token[:12]}... failed: {err_code}")
                # Common invalid token errors:
                # 'registration-token-not-registered', 'invalid-argument', 'not-found'
                if any(k in str(err_code).lower() for k in ["not-registered", "invalid", "not-found", "unregistered"]):
                    invalid_tokens.append(token)

        return {
            "success": success_count > 0 or failure_count == 0,
            "total_tokens": len(tokens),
            "success_count": success_count,
            "failure_count": failure_count,
            "invalid_tokens": invalid_tokens,
            "mode": "connected"
        }
    except Exception as e:
        logger.error(f"[FCM Error] send_multicast exception: {e}")
        return {
            "success": False,
            "total_tokens": len(tokens),
            "success_count": 0,
            "failure_count": len(tokens),
            "invalid_tokens": [],
            "error": str(e),
            "mode": mode
        }


# ── Firebase Storage Integration ──────────────────────────────────────

def upload_file_to_storage(
    file_bytes: bytes,
    storage_path: str,
    content_type: str,
    is_private: bool = True,
    metadata: Optional[Dict[str, str]] = None
) -> Dict[str, Any]:
    """
    Uploads a file to Firebase Storage.
    If credentials or bucket access are unavailable, safely saves to local uploads directory.
    """
    connected, mode = init_firebase_admin()
    clean_path = storage_path.lstrip("/").replace("\\", "/")

    if connected and _firebase_app is not None:
        try:
            bucket = storage.bucket(STORAGE_BUCKET)
            blob = bucket.blob(clean_path)

            custom_metadata = metadata or {}
            custom_metadata["is_private"] = "true" if is_private else "false"
            custom_metadata["uploaded_at"] = datetime.utcnow().isoformat()
            blob.metadata = custom_metadata

            blob.upload_from_string(file_bytes, content_type=content_type, timeout=3.0)

            download_url = None
            if not is_private:
                blob.make_public()
                download_url = blob.public_url
            else:
                # Generate a temporary signed URL valid for 24 hours
                try:
                    download_url = blob.generate_signed_url(
                        version="v4",
                        expiration=timedelta(hours=24),
                        method="GET"
                    )
                except Exception as sign_err:
                    logger.info(f"[Firebase Storage] Signed URL generated via endpoint proxy: {sign_err}")
                    download_url = f"/api/storage/download-by-path?path={clean_path}"

            return {
                "success": True,
                "storage_path": clean_path,
                "download_url": download_url,
                "file_size": len(file_bytes),
                "content_type": content_type,
                "is_private": is_private,
                "storage_provider": "firebase"
            }
        except Exception as e:
            logger.warning(f"[Firebase Storage Error] Cloud upload failed ({e}). Falling back to local secure storage.")

    # Local fallback storage
    local_abs_path = os.path.join(UPLOADS_DIR, clean_path.replace("/", os.sep))
    os.makedirs(os.path.dirname(local_abs_path), exist_ok=True)
    with open(local_abs_path, "wb") as f:
        f.write(file_bytes)

    local_url = f"/api/storage/download-by-path?path={clean_path}"

    return {
        "success": True,
        "storage_path": clean_path,
        "download_url": local_url,
        "file_size": len(file_bytes),
        "content_type": content_type,
        "is_private": is_private,
        "storage_provider": "local_fallback"
    }


def get_file_signed_url(storage_path: str, expiration_minutes: int = 60) -> str:
    """
    Generates a secure signed URL or authenticated download path for a file.
    """
    clean_path = storage_path.lstrip("/").replace("\\", "/")
    connected, _ = init_firebase_admin()

    if connected and _firebase_app is not None:
        try:
            bucket = storage.bucket(STORAGE_BUCKET)
            blob = bucket.blob(clean_path)
            return blob.generate_signed_url(
                version="v4",
                expiration=timedelta(minutes=expiration_minutes),
                method="GET"
            )
        except Exception as e:
            logger.warning(f"[Firebase Storage Signed URL] {e}")

    return f"/api/storage/download-by-path?path={clean_path}"


def read_file_from_storage(storage_path: str) -> Optional[Tuple[bytes, str]]:
    """
    Reads file bytes and content type from Firebase Storage or local fallback.
    """
    clean_path = storage_path.lstrip("/").replace("\\", "/")
    connected, _ = init_firebase_admin()

    # 1. Try Firebase Cloud Storage
    if connected and _firebase_app is not None:
        try:
            bucket = storage.bucket(STORAGE_BUCKET)
            blob = bucket.blob(clean_path)
            if blob.exists(timeout=3.0):
                data = blob.download_as_bytes(timeout=3.0)
                content_type = blob.content_type or "application/octet-stream"
                return data, content_type
        except Exception as e:
            logger.warning(f"[Firebase Storage Read] Cloud read failed: {e}")

    # 2. Check local fallback file
    local_abs_path = os.path.join(UPLOADS_DIR, clean_path.replace("/", os.sep))
    if os.path.isfile(local_abs_path):
        import mimetypes
        content_type, _ = mimetypes.guess_type(local_abs_path)
        with open(local_abs_path, "rb") as f:
            return f.read(), content_type or "application/octet-stream"

    return None


def delete_file_from_storage(storage_path: str) -> bool:
    """
    Deletes a file from Firebase Storage and/or local fallback.
    """
    clean_path = storage_path.lstrip("/").replace("\\", "/")
    connected, _ = init_firebase_admin()
    deleted = False

    if connected and _firebase_app is not None:
        try:
            bucket = storage.bucket(STORAGE_BUCKET)
            blob = bucket.blob(clean_path)
            if blob.exists(timeout=3.0):
                blob.delete(timeout=3.0)
                deleted = True
        except Exception as e:
            logger.warning(f"[Firebase Storage Delete] {e}")

    local_abs_path = os.path.join(UPLOADS_DIR, clean_path.replace("/", os.sep))
    if os.path.isfile(local_abs_path):
        try:
            os.remove(local_abs_path)
            deleted = True
        except Exception:
            pass

    return deleted
