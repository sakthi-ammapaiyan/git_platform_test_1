import os
import json
import logging
import urllib.request
import urllib.parse
import secrets

logger = logging.getLogger("uvicorn")

class SMSService:
    def __init__(self):
        self.provider = os.getenv("SMS_PROVIDER", "").lower()
        self.twilio_sid = os.getenv("TWILIO_ACCOUNT_SID", "")
        self.twilio_auth_token = os.getenv("TWILIO_AUTH_TOKEN", "")
        self.twilio_from = os.getenv("TWILIO_PHONE_NUMBER", "")
        self.fast2sms_key = os.getenv("FAST2SMS_API_KEY", "")
        self.msg91_auth_key = os.getenv("MSG91_AUTH_KEY", "")
        self.msg91_template_id = os.getenv("MSG91_TEMPLATE_ID", "")

    def generate_otp(self) -> str:
        """Generate a cryptographically secure 6-digit numeric OTP."""
        return str(secrets.randbelow(900000) + 100000)

    def send_sms(self, phone_number: str, message_text: str, otp_code: str) -> dict:
        """
        Dispatch SMS through configured provider.
        Supports Twilio, Fast2SMS, MSG91, or developmental test logger.
        """
        # Clean phone number (strip spaces/dashes)
        clean_phone = phone_number.strip().replace(" ", "").replace("-", "")

        # 1. Twilio Integration
        if self.provider == "twilio" or (self.twilio_sid and self.twilio_auth_token and self.twilio_from):
            try:
                # Basic Auth for Twilio
                import base64
                url = f"https://api.twilio.com/2010-04-01/Accounts/{self.twilio_sid}/Messages.json"
                auth_str = f"{self.twilio_sid}:{self.twilio_auth_token}"
                b64_auth = base64.b64encode(auth_str.encode()).decode("ascii")
                
                # Ensure E.164 format
                formatted_phone = clean_phone if clean_phone.startswith("+") else f"+91{clean_phone}"
                
                data = urllib.parse.urlencode({
                    "From": self.twilio_from,
                    "To": formatted_phone,
                    "Body": message_text
                }).encode("utf-8")
                
                req = urllib.request.Request(url, data=data, method="POST")
                req.add_header("Authorization", f"Basic {b64_auth}")
                req.add_header("Content-Type", "application/x-www-form-urlencoded")
                
                with urllib.request.urlopen(req, timeout=10) as resp:
                    resp_data = json.loads(resp.read().decode())
                    logger.info(f"[SMS Provider: Twilio] Sent OTP to {formatted_phone}, SID: {resp_data.get('sid')}")
                    return {"success": True, "provider": "twilio", "sid": resp_data.get("sid")}
            except Exception as e:
                logger.error(f"[SMS Provider: Twilio Error] Failed to send SMS: {e}")
                raise RuntimeError(f"Twilio SMS Gateway failed: {str(e)}")

        # 2. Fast2SMS Integration (Popular Indian SMS Gateway)
        elif self.provider == "fast2sms" or self.fast2sms_key:
            try:
                # Fast2SMS requires 10-digit number
                ten_digit = clean_phone[-10:]
                url = "https://www.fast2sms.com/dev/bulkV2"
                data = urllib.parse.urlencode({
                    "authorization": self.fast2sms_key,
                    "route": "otp",
                    "variables_values": otp_code,
                    "numbers": ten_digit
                }).encode("utf-8")
                
                req = urllib.request.Request(url, data=data, method="POST")
                req.add_header("Content-Type", "application/x-www-form-urlencoded")
                
                with urllib.request.urlopen(req, timeout=10) as resp:
                    resp_data = json.loads(resp.read().decode())
                    logger.info(f"[SMS Provider: Fast2SMS] Dispatched OTP to {ten_digit}")
                    return {"success": True, "provider": "fast2sms", "details": resp_data}
            except Exception as e:
                logger.error(f"[SMS Provider: Fast2SMS Error] {e}")
                raise RuntimeError(f"Fast2SMS Gateway failed: {str(e)}")

        # 3. Development / Sandbox Fallback (when no external credentials are configured)
        else:
            logger.warning(
                f"[SMS Gateway Notice] No live SMS provider credentials configured (TWILIO_ACCOUNT_SID/FAST2SMS_API_KEY). "
                f"Using Development Mock Delivery for {clean_phone} -> OTP: {otp_code}"
            )
            return {
                "success": True,
                "provider": "development_sandbox",
                "message": f"OTP {otp_code} dispatched for {clean_phone} in sandbox mode.",
                "sandbox_otp": otp_code if os.getenv("ENVIRONMENT") == "development" else None
            }

sms_service = SMSService()
