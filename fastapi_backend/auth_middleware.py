import os
import uuid
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
import firebase_admin
from firebase_admin import auth as fb_auth, credentials

try:
    from config import settings
    from database import get_db
    from models import User, UserRole, RevokedToken
    from security import decode_access_token
except ImportError:
    from fastapi_backend.config import settings
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, UserRole, RevokedToken
    from fastapi_backend.security import decode_access_token

# Initialize Firebase Admin SDK if serviceAccountKey.json is available
if not firebase_admin._apps:
    if os.path.exists(settings.FIREBASE_CREDENTIALS_PATH):
        cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
        firebase_admin.initialize_app(cred)
    elif os.getenv("GOOGLE_APPLICATION_CREDENTIALS"):
        try:
            firebase_admin.initialize_app()
        except Exception:
            pass

security = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    """
    Validates either a JWT Access Token or Firebase ID token.
    Enforces server-side session revocation via token_version & RevokedToken blacklist.
    """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    # 1. Try decoding as application JWT token
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        token_version = payload.get("token_version", 1)
        jti = payload.get("jti")

        # Check blacklist
        if jti:
            revoked = db.query(RevokedToken).filter(RevokedToken.token_jti == jti).first()
            if revoked:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="This session has been revoked. Please log in again.",
                    headers={"WWW-Authenticate": "Bearer"},
                )

        try:
            target_uid = uuid.UUID(str(user_id))
        except (ValueError, TypeError, AttributeError):
            target_uid = user_id

        user = db.query(User).filter(User.id == target_uid).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account associated with this token no longer exists.",
            )

        # Enforce server-side token revocation: token_version check
        if user.token_version != token_version:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired due to a logout or password reset. Please log in again.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account has been suspended or deactivated.",
            )

        return user

    except HTTPException:
        raise
    except Exception as jwt_err:
        pass

    # Development mock token check
    if settings.ENVIRONMENT == "development" and token.startswith("mock_token"):
        user = db.query(User).first()
        if user:
            return user
        raise HTTPException(status_code=401, detail="Mock user not found in database.")

    # 2. Check if token is a Firebase RS256 ID Token
    try:
        header = jwt.get_unverified_header(token)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, malformed, or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if header.get("alg") == "RS256":
        try:
            decoded_fb = fb_auth.verify_id_token(token)
            firebase_uid = decoded_fb.get("uid")
            user = db.query(User).filter(User.firebase_uid == firebase_uid).first()
            if not user:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Firebase user authenticated, but profile not registered in database.",
                )
            if not user.is_active:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="User account has been suspended or deactivated.",
                )
            return user
        except HTTPException:
            raise
        except Exception as fb_err:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Firebase authentication failed: {fb_err}",
                headers={"WWW-Authenticate": "Bearer"},
            )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid, expired, or revoked authentication token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

def require_roles(allowed_roles: list[UserRole]):
    """
    Role-Based Access Control dependency factory.
    Verifies user's role on the backend. Never trusts roles sent by frontend.
    Returns 401 for unauthenticated and 403 for unauthorized.
    """
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Requires one of roles: {[r.value for r in allowed_roles]}. Current role: {current_user.role.value}.",
            )
        return current_user
    return role_checker
