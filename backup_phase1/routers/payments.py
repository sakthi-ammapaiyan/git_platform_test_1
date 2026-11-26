"""
Payments Router – Razorpay payment integration.
"""
import os
import uuid
import hmac
import hashlib
from datetime import datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional

try:
    from database import get_db
    from models import Payment, PaymentStatus, PaymentMethod, ServiceBooking, BookingStatus, WorkerProfile, User, UserRole
    from auth_middleware import get_current_user, require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import Payment, PaymentStatus, PaymentMethod, ServiceBooking, BookingStatus, WorkerProfile, User, UserRole
    from fastapi_backend.auth_middleware import get_current_user, require_roles

router = APIRouter(prefix="/api/payments", tags=["Payments"])

RAZORPAY_KEY_ID = os.getenv("RAZORPAY_KEY_ID", "")
RAZORPAY_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")
PLATFORM_COMMISSION_PERCENT = float(os.getenv("PLATFORM_COMMISSION_PERCENT", "10"))


class CreateOrderRequest(BaseModel):
    booking_id: uuid.UUID
    amount: float


class VerifyPaymentRequest(BaseModel):
    booking_id: uuid.UUID
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class CashPaymentRequest(BaseModel):
    booking_id: uuid.UUID
    amount: float


@router.post("/create-order")
def create_payment_order(
    req: CreateOrderRequest,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Create a Razorpay payment order for a booking."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == req.booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if str(booking.customer_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You can only pay for your own bookings.")
    if booking.payment_status == PaymentStatus.paid:
        raise HTTPException(status_code=400, detail="This booking is already paid.")

    amount_paise = int(req.amount * 100)

    # Try Razorpay API if credentials are available
    razorpay_order_id = None
    if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET:
        try:
            import urllib.request
            import urllib.parse
            import json
            import base64

            url = "https://api.razorpay.com/v1/orders"
            auth_str = f"{RAZORPAY_KEY_ID}:{RAZORPAY_KEY_SECRET}"
            b64_auth = base64.b64encode(auth_str.encode()).decode("ascii")

            data = json.dumps({
                "amount": amount_paise,
                "currency": "INR",
                "receipt": f"booking_{booking.id}",
                "notes": {
                    "booking_id": str(booking.id),
                    "customer_id": str(current_user.id),
                }
            }).encode("utf-8")

            rq = urllib.request.Request(url, data=data, method="POST")
            rq.add_header("Authorization", f"Basic {b64_auth}")
            rq.add_header("Content-Type", "application/json")

            with urllib.request.urlopen(rq, timeout=15) as resp:
                resp_data = json.loads(resp.read().decode())
                razorpay_order_id = resp_data.get("id")
        except Exception as e:
            print(f"[Razorpay] Order creation failed: {e}")
            # Fall back to sandbox mode
            razorpay_order_id = f"order_sandbox_{uuid.uuid4().hex[:16]}"
    else:
        razorpay_order_id = f"order_sandbox_{uuid.uuid4().hex[:16]}"

    # Calculate commission split
    commission = round(req.amount * PLATFORM_COMMISSION_PERCENT / 100, 2)
    worker_payout = round(req.amount - commission, 2)

    # Create payment record
    payment = Payment(
        booking_id=req.booking_id,
        customer_id=current_user.id,
        worker_id=booking.worker_id,
        amount=req.amount,
        razorpay_order_id=razorpay_order_id,
        status=PaymentStatus.created,
        platform_commission=commission,
        worker_payout=worker_payout,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    return {
        "payment_id": str(payment.id),
        "razorpay_order_id": razorpay_order_id,
        "razorpay_key_id": RAZORPAY_KEY_ID or "rzp_test_sandbox",
        "amount": amount_paise,
        "currency": "INR",
        "booking_id": str(req.booking_id),
    }


@router.post("/verify")
def verify_payment(
    req: VerifyPaymentRequest,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Verify Razorpay payment signature and capture payment."""
    payment = db.query(Payment).filter(Payment.booking_id == req.booking_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found.")

    # Verify HMAC signature (skip in sandbox mode)
    if RAZORPAY_KEY_SECRET and not req.razorpay_order_id.startswith("order_sandbox"):
        expected_signature = hmac.new(
            RAZORPAY_KEY_SECRET.encode("utf-8"),
            f"{req.razorpay_order_id}|{req.razorpay_payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        if not hmac.compare_digest(expected_signature, req.razorpay_signature):
            payment.status = PaymentStatus.failed
            db.commit()
            raise HTTPException(status_code=400, detail="Payment verification failed. Signature mismatch.")

    # Update payment
    payment.razorpay_payment_id = req.razorpay_payment_id
    payment.razorpay_signature = req.razorpay_signature
    payment.status = PaymentStatus.paid
    payment.paid_at = datetime.utcnow()

    # Update booking payment status
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == req.booking_id).first()
    if booking:
        booking.payment_status = PaymentStatus.paid
        booking.final_price = payment.amount

        # Update worker earnings
        if booking.worker_id:
            wp = db.query(WorkerProfile).join(User).filter(User.id == booking.worker_id).first()
            if wp:
                wp.total_earnings = (wp.total_earnings or 0) + payment.worker_payout

    db.commit()
    return {
        "status": "success",
        "message": "Payment verified and captured successfully.",
        "payment_id": str(payment.id),
        "amount": float(payment.amount),
        "worker_payout": float(payment.worker_payout),
        "platform_commission": float(payment.platform_commission),
    }


@router.post("/cash")
def record_cash_payment(
    req: CashPaymentRequest,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Record a cash payment collected by worker."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == req.booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You can only record payments for your own bookings.")

    commission = round(req.amount * PLATFORM_COMMISSION_PERCENT / 100, 2)
    worker_payout = round(req.amount - commission, 2)

    payment = Payment(
        booking_id=req.booking_id,
        customer_id=booking.customer_id,
        worker_id=current_user.id,
        amount=req.amount,
        payment_method=PaymentMethod.cash,
        status=PaymentStatus.paid,
        platform_commission=commission,
        worker_payout=worker_payout,
        paid_at=datetime.utcnow(),
    )
    db.add(payment)
    booking.payment_status = PaymentStatus.paid
    booking.final_price = req.amount
    db.commit()

    return {"status": "success", "message": "Cash payment recorded.", "payment_id": str(payment.id)}


@router.get("/history")
def payment_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get payment history for the current user."""
    if current_user.role == UserRole.customer:
        payments = db.query(Payment).filter(Payment.customer_id == current_user.id).order_by(Payment.created_at.desc()).all()
    elif current_user.role == UserRole.worker:
        payments = db.query(Payment).filter(Payment.worker_id == current_user.id).order_by(Payment.created_at.desc()).all()
    else:
        payments = db.query(Payment).order_by(Payment.created_at.desc()).limit(100).all()

    return [
        {
            "id": str(p.id),
            "booking_id": str(p.booking_id),
            "amount": float(p.amount),
            "currency": p.currency,
            "payment_method": p.payment_method.value if hasattr(p.payment_method, 'value') else p.payment_method,
            "status": p.status.value if hasattr(p.status, 'value') else p.status,
            "platform_commission": float(p.platform_commission or 0),
            "worker_payout": float(p.worker_payout or 0),
            "razorpay_payment_id": p.razorpay_payment_id,
            "paid_at": p.paid_at,
            "created_at": p.created_at,
        }
        for p in payments
    ]

