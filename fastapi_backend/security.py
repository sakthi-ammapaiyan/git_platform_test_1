import os
import uuid
import datetime
import hashlib
import hmac
import re
from typing import Optional, Tuple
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

COMMON_DUMMY_NUMBERS = {
    "0000000000",
    "1111111111",
    "2222222222",
    "3333333333",
    "4444444444",
    "5555555555",
    "6666666666",
    "7777777777",
    "8888888888",
    "9999999999",
    "1234567890",
    "0123456789",
    "9876543210",
    "0987654321",
    "1122334455",
    "1212121212",
}

def normalize_and_validate_indian_mobile(phone_raw: str) -> tuple[bool, Optional[str], str]:
    """
    Normalizes and strictly validates Indian mobile numbers according to National Numbering Plan.
    
    Requirements:
    1. Accept valid Indian mobile numbers containing exactly 10 digits.
    2. The first digit must be 6, 7, 8, or 9.
    3. Support optional country code +91.
    4. Normalize input by removing permitted spaces and hyphens before validation.
    5. Reject invalid formats, letters, special characters, numbers shorter or longer than 10 digits, and invalid starting digits.
    6. Reject common dummy/test numbers (0000000000, 1111111111, 2222222222, 1234567890, 9876543210, repetitive single digits).
    
    Returns:
        (is_valid: bool, normalized_10_digit_phone: Optional[str], error_message: str)
    """
    if not phone_raw or not isinstance(phone_raw, str):
        return False, None, "Enter a valid 10-digit Indian mobile number."

    trimmed = phone_raw.strip()
    if not trimmed:
        return False, None, "Enter a valid 10-digit Indian mobile number."

    # Reject forbidden characters: letters, punctuation, special symbols outside +, -, (, ), space
    if re.search(r"[^\d\s\+\-\(\)]", trimmed):
        return False, None, "Enter a valid 10-digit Indian mobile number."

    # Strip permitted formatting: spaces, hyphens, parentheses
    clean = re.sub(r"[\s\-\(\)]", "", trimmed)

    # Handle + prefix: + is only valid at the very beginning with 91 country code
    if "+" in clean:
        if not clean.startswith("+") or clean.count("+") > 1 or not clean.startswith("+91"):
            return False, None, "Enter a valid 10-digit Indian mobile number."
        clean = clean[3:]  # Remove '+91'
    else:
        # If starts with 91 and has 12 digits total
        if clean.startswith("91") and len(clean) == 12:
            clean = clean[2:]
        # If starts with 0 and has 11 digits total (trunk code)
        elif clean.startswith("0") and len(clean) == 11:
            clean = clean[1:]

    # Must contain only digits and be exactly 10 digits
    if not clean.isdigit() or len(clean) != 10:
        return False, None, "Enter a valid 10-digit Indian mobile number."

    # Must start with 6, 7, 8, or 9
    if clean[0] not in ("6", "7", "8", "9"):
        return False, None, "Enter a valid 10-digit Indian mobile number."

    # Check for dummy / repetitive numbers
    if clean in COMMON_DUMMY_NUMBERS or len(set(clean)) == 1:
        return False, None, "Enter a valid 10-digit Indian mobile number."

    return True, clean, ""

def normalize_phone_number(phone: str) -> str:
    """
    Normalizes phone numbers to standard 10-digit Indian mobile format.
    For example: '+91 98765 43210' -> '9876543210', '09876543210' -> '9876543210'
    Returns normalized 10-digit format for consistent indexing and constraint matching.
    """
    is_valid, clean_phone, _ = normalize_and_validate_indian_mobile(phone)
    if is_valid and clean_phone:
        return clean_phone
    digits = re.sub(r"\D", "", phone or "")
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    elif digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    return digits[-10:] if len(digits) >= 10 else digits
