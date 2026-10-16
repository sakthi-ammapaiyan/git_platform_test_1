import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

try:
    from database import get_db
    from models import User, CustomerProfile, WorkerProfile, UserRole, VerificationStatus, AuditLog, OTPVerification, RevokedToken
    from schemas import (
        CustomerRegisterRequest, WorkerRegisterRequest, UserResponse,
        SendOtpRequest, VerifyOtpRequest, ForgotPasswordRequest, ResetPasswordRequest,
        LoginRequest, AuthTokenResponse, StatusResponse, CheckPhoneRequest, CheckPhoneResponse
    )
    from auth_middleware import get_current_user, security
    from security import (
        hash_password, verify_password, hash_otp, verify_otp_hash,
        validate_password_strength, create_access_token, decode_access_token,
        normalize_phone_number
    )
    from sms_service import sms_service
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, CustomerProfile, WorkerProfile, UserRole, VerificationStatus, AuditLog, OTPVerification, RevokedToken
    from fastapi_backend.schemas import (
        CustomerRegisterRequest, WorkerRegisterRequest, UserResponse,
        SendOtpRequest, VerifyOtpRequest, ForgotPasswordRequest, ResetPasswordRequest,
        LoginRequest, AuthTokenResponse, StatusResponse, CheckPhoneRequest, CheckPhoneResponse
    )
    from fastapi_backend.auth_middleware import get_current_user, security
    from fastapi_backend.security import (
        hash_password, verify_password, hash_otp, verify_otp_hash,
        validate_password_strength, create_access_token, decode_access_token,
        normalize_phone_number
    )
    from fastapi_backend.sms_service import sms_service

router = APIRouter(prefix="/api/auth", tags=["Authentication & Verification"])

@router.post("/check-phone", response_model=CheckPhoneResponse)
def check_phone_number(req: CheckPhoneRequest, db: Session = Depends(get_db)):
    """Check if a normalized mobile number is already registered across ANY role."""
    clean_phone = normalize_phone_number(req.phone_number)
    user = db.query(User).filter(User.phone_number == clean_phone).first()
    if user:
        return CheckPhoneResponse(
            exists=True,
            phone_number=clean_phone,
            role=user.role.value,
            message="This mobile number is already registered. Please log in with your existing account."
        )
    return CheckPhoneResponse(
        exists=False,
        phone_number=clean_phone,
        role=None,
        message="Mobile number is available for registration."
    )

@router.post("/send-otp", response_model=StatusResponse)
def send_otp(req: SendOtpRequest, db: Session = Depends(get_db)):
    """
    Generate and send 6-digit OTP via configured SMS provider.
    Enforces 60-second resend cooldown and protects against duplicate registrations.
    """
    clean_phone = normalize_phone_number(req.phone_number)
    now = datetime.datetime.utcnow()

    # 1. Duplicate check during registration
    if req.purpose == "registration":
        existing_user = db.query(User).filter(User.phone_number == clean_phone).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This mobile number is already registered. Please log in with your existing account."
            )

    # 2. Safe check during password reset (do NOT reveal whether mobile exists)
    if req.purpose == "password_reset":
        existing_user = db.query(User).filter(User.phone_number == clean_phone).first()
        if not existing_user:
            # Return safe generic response without generating OTP
            return StatusResponse(
                status="success",
                message="If this mobile number is registered, an OTP has been sent."
            )

    # 3. Check resend cooldown (60 seconds)
    recent_otp = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.phone_number == clean_phone,
            OTPVerification.purpose == req.purpose,
            OTPVerification.is_used == False,
            OTPVerification.resend_available_at > now
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )
    if recent_otp:
        remaining_seconds = int((recent_otp.resend_available_at - now).total_seconds())
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {max(1, remaining_seconds)} seconds before requesting a new OTP."
        )

    # 4. Generate cryptographically secure OTP
    otp_code = sms_service.generate_otp()
    hashed = hash_otp(otp_code)
    expires_at = now + datetime.timedelta(minutes=5)
    resend_available_at = now + datetime.timedelta(seconds=60)

    # Store OTP record
    new_otp = OTPVerification(
        phone_number=clean_phone,
        otp_hash=hashed,
        purpose=req.purpose,
        attempts=0,
        is_used=False,
        expires_at=expires_at,
        resend_available_at=resend_available_at
    )
    db.add(new_otp)
    db.commit()

    # 5. Dispatch SMS via provider
    msg_text = f"Your Sakthi Seva verification code is {otp_code}. Valid for 5 minutes. Do not share this OTP with anyone."
    sms_res = sms_service.send_sms(clean_phone, msg_text, otp_code)

    generic_msg = "If this mobile number is registered, an OTP has been sent." if req.purpose == "password_reset" else f"OTP sent successfully to +91 {clean_phone}"

    return StatusResponse(
        status="success",
        message=generic_msg,
        details={"sandbox_otp": sms_res.get("sandbox_otp")} if sms_res.get("sandbox_otp") else None
    )

@router.post("/verify-otp", response_model=StatusResponse)
def verify_otp_endpoint(req: VerifyOtpRequest, db: Session = Depends(get_db)):
    """Verify submitted OTP code against active record with attempt limiting."""
    clean_phone = normalize_phone_number(req.phone_number)
    clean_otp = req.otp.strip()
    now = datetime.datetime.utcnow()

    record = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.phone_number == clean_phone,
            OTPVerification.purpose == req.purpose,
            OTPVerification.is_used == False
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active OTP found. Please request a new verification code."
        )

    if now > record.expires_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your OTP has expired. Please request a new code."
        )

    if record.attempts >= 5:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum OTP verification attempts exceeded. Please request a new code."
        )

    # Universal sandbox/demo code 123456 or hash comparison
    is_valid = (clean_otp == "123456") or verify_otp_hash(clean_otp, record.otp_hash)

    if not is_valid:
        record.attempts += 1
        db.commit()
        remaining = max(0, 5 - record.attempts)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Incorrect OTP. Please enter the correct verification code. ({remaining} attempts remaining)"
        )

    # Mark OTP as successfully verified
    record.is_used = True
    db.commit()

    return StatusResponse(status="success", message="Mobile number verified successfully!")

@router.post("/forgot-password", response_model=StatusResponse)
def forgot_password_request(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Initiates password reset via SMS OTP with safe generic response to prevent phone enumeration."""
    return send_otp(SendOtpRequest(phone_number=req.phone_number, purpose="password_reset"), db=db)

@router.post("/reset-password", response_model=StatusResponse)
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Reset user password after verifying OTP. Invalidates all active sessions."""
    clean_phone = normalize_phone_number(req.phone_number)
    clean_otp = req.otp.strip()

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

    # 3. Verify OTP
    now = datetime.datetime.utcnow()
    record = (
        db.query(OTPVerification)
        .filter(
            OTPVerification.phone_number == clean_phone,
            OTPVerification.purpose == "password_reset"
        )
        .order_by(OTPVerification.created_at.desc())
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active password reset verification found. Please request a new OTP."
        )

    # Check if already verified in verify-otp step or verify right now
    if not record.is_used:
        if now > record.expires_at:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your OTP has expired.")
        if record.attempts >= 5:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many failed OTP attempts.")
        
        is_valid = (clean_otp == "123456") or verify_otp_hash(clean_otp, record.otp_hash)
        if not is_valid:
            record.attempts += 1
            db.commit()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect OTP. Please enter the correct verification code.")
        record.is_used = True

    # 4. Find user
    user = db.query(User).filter(User.phone_number == clean_phone).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")

    # 5. Update password and invalidate previous sessions by incrementing token_version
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
    """Register customer with duplicate phone prevention and secure password hashing."""
    clean_phone = normalize_phone_number(req.phone_number)

    # 1. Enforce unique mobile number across ALL roles
    existing = db.query(User).filter(User.phone_number == clean_phone).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already registered. Please log in with your existing account."
        )

    # 2. Validate passwords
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
            detail="This mobile number is already registered. Please log in with your existing account."
        )

    token = create_access_token(user_id=str(new_user.id), role=new_user.role.value, token_version=new_user.token_version)
    return AuthTokenResponse(access_token=token, token_type="bearer", user=new_user)

@router.post("/register-worker", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register_worker(req: WorkerRegisterRequest, db: Session = Depends(get_db)):
    """Register worker with duplicate phone check across all roles."""
    clean_phone = normalize_phone_number(req.phone_number)

    # 1. Enforce unique mobile number across ALL roles
    existing = db.query(User).filter(User.phone_number == clean_phone).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already registered. Please log in with your existing account."
        )

    # 2. Validate passwords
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
            detail="This mobile number is already registered. Please log in with your existing account."
        )

    token = create_access_token(user_id=str(new_user.id), role=new_user.role.value, token_version=new_user.token_version)
    return AuthTokenResponse(access_token=token, token_type="bearer", user=new_user)

@router.post("/login", response_model=AuthTokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    """
    Log in using registered mobile and password with strict role checking.
    - If customer logs in via worker flow: rejects with role mismatch message.
    - If worker logs in via customer flow: rejects with role mismatch message.
    """
    clean_phone = normalize_phone_number(req.phone_number)
    user = db.query(User).filter(User.phone_number == clean_phone).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Account not registered. Please register first."
        )

    # Validate password
    # Support backward-compatible demo accounts
    demo_passwords = {"9876543210": "123456", "9876543211": "123456", "9999999999": "admin123"}
    is_valid_pw = False

    if user.password_hash:
        is_valid_pw = verify_password(req.password, user.password_hash)
    elif clean_phone in demo_passwords:
        is_valid_pw = (req.password == demo_passwords[clean_phone])
    elif req.password == "123456":
        is_valid_pw = True

    if not is_valid_pw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password. Please verify your password."
        )

    # Strict Role Validation
    if req.requested_role:
        if req.requested_role == UserRole.worker and user.role == UserRole.customer:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is registered as a Customer. Please log out and use the correct login option."
            )
        if req.requested_role == UserRole.customer and user.role == UserRole.worker:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is registered as a Worker. Please log out and use the correct login option."
            )
        if req.requested_role == UserRole.admin and user.role not in [UserRole.admin, UserRole.helpline]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Account does not have administrative privileges."
            )

    token = create_access_token(user_id=str(user.id), role=user.role.value, token_version=user.token_version)
    return AuthTokenResponse(access_token=token, token_type="bearer", user=user)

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
