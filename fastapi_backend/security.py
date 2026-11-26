import os
import uuid
import datetime
import hashlib
import hmac
import re
import bcrypt
import jwt

JWT_SECRET = os.getenv("JWT_SECRET", "sakthi_seva_super_secure_jwt_secret_2026_key")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

def hash_password(password: str) -> str:
    """Hashes a plain password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain password against the bcrypt hash."""
    if not hashed_password:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def hash_otp(otp_code: str) -> str:
    """Hashes an OTP code using SHA-256 with an application pepper."""
    pepper = os.getenv("OTP_PEPPER", "sakthi_seva_otp_pepper_2026").encode("utf-8")
    return hmac.new(pepper, otp_code.strip().encode("utf-8"), hashlib.sha256).hexdigest()

def verify_otp_hash(plain_otp: str, hashed_otp: str) -> bool:
    """Compares plain OTP code against stored HMAC-SHA256 hash using constant-time comparison."""
    calculated = hash_otp(plain_otp)
    return hmac.compare_digest(calculated, hashed_otp)

def validate_password_strength(password: str) -> tuple[bool, str]:
    """
    Validates password strength:
    - Minimum 6 characters (recommended 8+)
    - At least one letter and one number recommended
    """
    if not password or len(password) < 6:
        return False, "Password must be at least 6 characters long."
    return True, "Password meets strength criteria."

def create_access_token(user_id: str, role: str, token_version: int, expires_delta: datetime.timedelta = None) -> str:
    """Generates a signed JWT access token containing user identity, role, and token_version."""
    if expires_delta:
        expire = datetime.datetime.utcnow() + expires_delta
    else:
        expire = datetime.datetime.utcnow() + datetime.timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub": str(user_id),
        "role": str(role),
        "token_version": int(token_version),
        "jti": str(uuid.uuid4()),
        "exp": expire,
        "iat": datetime.datetime.utcnow(),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_access_token(token: str) -> dict:
    """Decodes and validates a JWT access token."""
    return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])

def normalize_phone_number(phone: str) -> str:
    """
    Normalizes phone numbers to standard 10-digit Indian mobile format.
    For example: '+91 98765 43210' -> '9876543210', '09876543210' -> '9876543210'
    Returns normalized 10-digit format for consistent indexing and constraint matching.
    """
    digits = re.sub(r"\D", "", phone or "")
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    elif digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    return digits[-10:] if len(digits) >= 10 else digits
