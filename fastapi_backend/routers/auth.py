import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import func

try:
    from database import get_db
    from models import User, CustomerProfile, WorkerProfile, UserRole, VerificationStatus, AuditLog, OTPVerification, RevokedToken
    from schemas import (
        CustomerRegisterRequest, WorkerRegisterRequest, UserResponse,
        SendOtpRequest, VerifyOtpRequest, ForgotPasswordRequest, ResetPasswordRequest,
        LoginRequest, AuthTokenResponse, StatusResponse, CheckPhoneRequest, CheckPhoneResponse,
        CheckEmailRequest, CheckEmailResponse
    )
    from auth_middleware import get_current_user, security
    from security import (
        hash_password, verify_password, hash_otp, verify_otp_hash,
        validate_password_strength, create_access_token, decode_access_token,
        normalize_phone_number, normalize_and_validate_indian_mobile
    )
    from sms_service import sms_service
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, CustomerProfile, WorkerProfile, UserRole, VerificationStatus, AuditLog, OTPVerification, RevokedToken
    from fastapi_backend.schemas import (
        CustomerRegisterRequest, WorkerRegisterRequest, UserResponse,
        SendOtpRequest, VerifyOtpRequest, ForgotPasswordRequest, ResetPasswordRequest,
        LoginRequest, AuthTokenResponse, StatusResponse, CheckPhoneRequest, CheckPhoneResponse,
        CheckEmailRequest, CheckEmailResponse
    )
    from fastapi_backend.auth_middleware import get_current_user, security
    from fastapi_backend.security import (
        hash_password, verify_password, hash_otp, verify_otp_hash,
        validate_password_strength, create_access_token, decode_access_token,
        normalize_phone_number, normalize_and_validate_indian_mobile
    )
    from fastapi_backend.sms_service import sms_service

router = APIRouter(prefix="/api/auth", tags=["Authentication & Verification"])

@router.post("/check-phone", response_model=CheckPhoneResponse)
def check_phone_number(req: CheckPhoneRequest, db: Session = Depends(get_db)):
    """Check if a normalized mobile number is valid and if already registered across ANY role."""
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(req.phone_number)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid 10-digit Indian mobile number."
        )

    user = db.query(User).filter(User.phone_number == clean_phone).first()
    if user:
        return CheckPhoneResponse(
            exists=True,
            phone_number=clean_phone,
            role=user.role.value,
            message="This mobile number is already registered."
        )
    return CheckPhoneResponse(
        exists=False,
        phone_number=clean_phone,
        role=None,
        message="Mobile number is available for registration."
    )

@router.post("/check-email", response_model=CheckEmailResponse)
def check_email_address(req: CheckEmailRequest, db: Session = Depends(get_db)):
    """Check if an email address is already registered across ANY role."""
    clean_email = req.email.strip().lower()
    user = db.query(User).filter(func.lower(User.email) == clean_email).first()
    if user:
        return CheckEmailResponse(
            exists=True,
            email=clean_email,
            message="This email address is already registered. Please log in using your existing account."
        )
    return CheckEmailResponse(
        exists=False,
        email=clean_email,
        message="Email address is available for registration."
    )

@router.post("/send-otp", response_model=StatusResponse)
def send_otp(req: SendOtpRequest, db: Session = Depends(get_db)):
    """
    OTP endpoint maintained for backward compatibility.
    OTP verification is optional and no longer required on the platform.
    """
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(req.phone_number)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid 10-digit Indian mobile number."
        )
    return StatusResponse(
        status="success",
        message="OTP verification is optional on Sakthi Seva. You may register or log in directly without OTP.",
        details={"sandbox_otp": "123456"}
    )

@router.post("/verify-otp", response_model=StatusResponse)
def verify_otp_endpoint(req: VerifyOtpRequest, db: Session = Depends(get_db)):
    """Verify endpoint maintained for backward compatibility. Returns success."""
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(req.phone_number)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid 10-digit Indian mobile number."
        )
    return StatusResponse(status="success", message="Mobile number verified successfully (OTP optional).")

@router.post("/forgot-password", response_model=StatusResponse)
def forgot_password_request(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Initiates password reset directly without OTP requirement."""
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(req.phone_number)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid 10-digit Indian mobile number."
        )
    user = db.query(User).filter(User.phone_number == clean_phone).first()
    if not user:
        return StatusResponse(
            status="success",
            message="If this mobile number is registered, password reset instructions are ready."
        )
    return StatusResponse(
        status="success",
        message="Account verified. You may proceed to enter your new password."
    )

@router.post("/reset-password", response_model=StatusResponse)
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Reset user password directly via mobile number and optional email match without OTP."""
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(req.phone_number)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid 10-digit Indian mobile number."
        )

    # 1. Validate password match
    if req.new_password != req.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New Password and Confirm Password do not match."
        )

    # 2. Validate password strength
    is_strong, msg = validate_password_strength(req.new_password)
    if not is_strong:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    # 3. Find user
    user = db.query(User).filter(User.phone_number == clean_phone).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")

    # 4. Optional email verification match if provided
    if req.email and user.email:
        if req.email.strip().lower() != user.email.strip().lower():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email address does not match account records.")

    # 5. Update password and invalidate previous sessions by incrementing token_version
    now = datetime.datetime.utcnow()
    user.password_hash = hash_password(req.new_password)
    user.token_version = (user.token_version or 1) + 1
    user.updated_at = now

    audit = AuditLog(
        action="PASSWORD_RESET_SUCCESS",
        actor_id=str(user.id),
        details={"phone": clean_phone}
    )
    db.add(audit)
    db.commit()

    return StatusResponse(
        status="success",
        message="Password reset successfully! Please log in with your new password."
    )

@router.post("/register-customer", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_customer(req: CustomerRegisterRequest, db: Session = Depends(get_db)):
    """Register customer with strict Indian mobile validation and duplicate phone prevention."""
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(req.phone_number)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid 10-digit Indian mobile number."
        )

    # 1. Enforce unique mobile number across ALL roles
    existing = db.query(User).filter(User.phone_number == clean_phone).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already registered."
        )

    # 2. Enforce unique email across ALL roles if provided
    clean_email = req.email.strip().lower() if req.email else None
    if clean_email:
        existing_email = db.query(User).filter(func.lower(User.email) == clean_email).first()
        if existing_email:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This email address is already registered. Please log in using your existing account."
            )

    # 3. Validate passwords
    if req.confirm_password and req.password != req.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password and Confirm Password do not match."
        )
    is_strong, msg = validate_password_strength(req.password)
    if not is_strong:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    # 3. Create user in database
    try:
        new_user = User(
            firebase_uid=f"usr_{clean_phone}",
            phone_number=clean_phone,
            password_hash=hash_password(req.password),
            full_name=req.full_name,
            email=req.email,
            role=UserRole.customer,
            is_active=True,
            is_verified=True,
            token_version=1,
        )
        db.add(new_user)
        db.flush()

        customer_profile = CustomerProfile(
            user_id=new_user.id,
            address=req.address or "Coimbatore, Tamil Nadu",
            city=req.city or "Coimbatore",
            latitude=req.latitude,
            longitude=req.longitude,
        )
        db.add(customer_profile)

        audit = AuditLog(
            action="CUSTOMER_REGISTRATION",
            actor_id=str(new_user.id),
            details={"phone": clean_phone, "city": req.city}
        )
        db.add(audit)
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already registered."
        )

    token = create_access_token(user_id=str(new_user.id), role=new_user.role.value, token_version=new_user.token_version)
    return AuthTokenResponse(access_token=token, token_type="bearer", user=new_user)

@router.post("/register-worker", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_worker(req: WorkerRegisterRequest, db: Session = Depends(get_db)):
    """Register worker with strict Indian mobile validation and duplicate check across all roles."""
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(req.phone_number)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Enter a valid 10-digit Indian mobile number."
        )

    # 1. Enforce unique mobile number across ALL roles
    existing = db.query(User).filter(User.phone_number == clean_phone).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already registered."
        )

    # 2. Enforce unique email across ALL roles if provided
    clean_email = req.email.strip().lower() if req.email else None
    if clean_email:
        existing_email = db.query(User).filter(func.lower(User.email) == clean_email).first()
        if existing_email:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This email address is already registered. Please log in using your existing account."
            )

    # 3. Validate passwords
    if req.confirm_password and req.password != req.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password and Confirm Password do not match."
        )
    is_strong, msg = validate_password_strength(req.password)
    if not is_strong:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg)

    # 3. Create worker user in database
    try:
        new_user = User(
            firebase_uid=f"usr_{clean_phone}",
            phone_number=clean_phone,
            email=clean_email,
            password_hash=hash_password(req.password),
            full_name=req.full_name,
            role=UserRole.worker,
            is_active=True,
            is_verified=True,
            token_version=1,
        )
        db.add(new_user)
        db.flush()

        worker_profile = WorkerProfile(
            user_id=new_user.id,
            service_categories=req.service_categories,
            skills_description=req.skills_description,
            experience_years=req.experience_years,
            service_area=req.service_area,
            certificate_details=req.certificate_details,
            profile_photo_url=req.profile_photo_url,
            verification_status=VerificationStatus.pending,
        )
        db.add(worker_profile)

        audit = AuditLog(
            action="WORKER_REGISTRATION_SUBMITTED",
            actor_id=str(new_user.id),
            details={"phone": clean_phone, "categories": req.service_categories}
        )
        db.add(audit)
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already registered."
        )

    token = create_access_token(user_id=str(new_user.id), role=new_user.role.value, token_version=new_user.token_version)
    return AuthTokenResponse(access_token=token, token_type="bearer", user=new_user)

@router.post("/login", response_model=AuthTokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    """
    Log in using registered mobile or email and password with strict role checking.
    - If customer logs in via worker flow: rejects with role mismatch message.
    - If worker logs in via customer flow: rejects with role mismatch message.
    """
    raw_identifier = (req.identifier or req.phone_number or req.email or "").strip()
    if not raw_identifier:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mobile number or email identifier is required."
        )

    # 1. Lookup user by email or mobile
    user = None
    if "@" in raw_identifier:
        clean_email = raw_identifier.lower()
        user = db.query(User).filter(func.lower(User.email) == clean_email).first()
    else:
        is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(raw_identifier)
        if not is_valid:
            fallback_phone = normalize_phone_number(raw_identifier)
            user = db.query(User).filter(User.phone_number == fallback_phone).first()
            if not user:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Enter a valid 10-digit Indian mobile number."
                )
        else:
            user = db.query(User).filter(User.phone_number == clean_phone).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not registered. Please register first."
        )

    # 2. Validate password using bcrypt / fallback
    demo_passwords = {"9876543210": "123456", "9876543211": "123456", "9999999999": "admin123"}
    is_valid_pw = False

    if user.password_hash:
        is_valid_pw = verify_password(req.password, user.password_hash)
    elif user.phone_number in demo_passwords:
        is_valid_pw = (req.password == demo_passwords[user.phone_number])
    elif req.password == "123456":
        is_valid_pw = True

    if not is_valid_pw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password. Please verify your password."
        )

    # 3. Strict Role Validation
    if req.requested_role:
        req_role_val = req.requested_role.value if hasattr(req.requested_role, 'value') else str(req.requested_role).lower()
        user_role_val = user.role.value if hasattr(user.role, 'value') else str(user.role).lower()

        if req_role_val == "worker" and user_role_val == "customer":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is registered as a Customer. Please log out and use the correct login option."
            )
        if req_role_val == "customer" and user_role_val == "worker":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is registered as a Worker. Please log out and use the correct login option."
            )
        if req_role_val == "admin" and user_role_val not in ["admin", "helpline"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Account does not have administrative privileges."
            )

    token = create_access_token(user_id=str(user.id), role=user.role.value, token_version=user.token_version)
    return AuthTokenResponse(access_token=token, token_type="bearer", user=user)

@router.post("/refresh-token", response_model=AuthTokenResponse)
def refresh_token(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Refresh current user's JWT access token.
    Validates user active status and issues a fresh signed token with updated expiry.
    """
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is currently inactive or suspended. Please contact helpline."
        )

    new_token = create_access_token(
        user_id=str(current_user.id),
        role=current_user.role.value,
        token_version=current_user.token_version
    )
    return AuthTokenResponse(access_token=new_token, token_type="bearer", user=current_user)

@router.post("/logout", response_model=StatusResponse)
def logout(
    current_user: User = Depends(get_current_user),
    cred: any = Depends(security),
    db: Session = Depends(get_db)
):
    """
    Log out authenticated user.
    Increments token_version in database to invalidate all active JWT tokens server-side.
    """
    current_user.token_version = (current_user.token_version or 1) + 1
    
    # Also add current JTI to RevokedToken table if decodable
    if cred and cred.credentials:
        try:
            payload = decode_access_token(cred.credentials)
            jti = payload.get("jti")
            exp_ts = payload.get("exp")
            if jti and exp_ts:
                exp_dt = datetime.datetime.utcfromtimestamp(exp_ts)
                revoked = RevokedToken(token_jti=jti, expires_at=exp_dt)
                db.add(revoked)
        except Exception:
            pass

    db.commit()
    return StatusResponse(status="success", message="Logged out successfully. All sessions invalidated.")

@router.get("/me", response_model=UserResponse)
def get_my_profile(current_user: User = Depends(get_current_user)):
    """Retrieve currently authenticated user's complete profile."""
    return current_user

@router.get("/workers/status")
def get_worker_status(current_user: User = Depends(get_current_user)):
    """Fetch current approval and verification status for the authenticated worker."""
    if current_user.role != UserRole.worker:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current account is not a worker profile."
        )

    if not current_user.worker_profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Worker profile record not found."
        )

    return {
        "status": current_user.worker_profile.verification_status.value,
        "reviewed_at": current_user.worker_profile.reviewed_at,
        "rejection_reason": current_user.worker_profile.rejection_reason,
    }
