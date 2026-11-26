"""
Sakthi Seva – Direct Functional Test Suite for FCM & Firebase Storage Integration
Directly tests router endpoints and services with SQLite/PostgreSQL database session.
Tests device tokens, push notifications, storage uploads, access control,
booking notifications, payment notifications, and worker matching rules.
"""
import sys
import os
import uuid
import json
import base64
import asyncio
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fastapi_backend"))

from sqlalchemy.orm import Session
from database import engine, SessionLocal, Base
import models
from models import (
    User, UserRole, CustomerProfile, WorkerProfile, WorkerSkill, Skill,
    Service, ServiceBooking, BookingStatus, Payment, PaymentStatus,
    DeviceToken, Notification, StoredFile, AuditLog, SupportTicket
)
from services.firebase_service import (
    send_fcm_multicast, upload_file_to_storage, get_file_signed_url,
    read_file_from_storage, delete_file_from_storage
)
from services.notification_service import (
    create_notification, register_device_token, remove_device_token,
    notify_users_by_role
)
from services.matching_service import validate_worker_qualification

# Router endpoint imports
from routers.notifications import (
    save_device_token, delete_device_token, get_user_device_tokens,
    get_my_notifications, get_unread_count, mark_as_read, mark_all_as_read,
    delete_notification, DeviceTokenRequest, RemoveTokenRequest
)
from routers.storage import (
    process_file_upload, upload_file, list_files, get_file_details, download_file, delete_file
)
from routers.bookings import (
    create_booking, accept_booking, BookingCreateRequest
)
from routers.payments import (
    create_payment_order, verify_payment, record_cash_payment,
    CreateOrderRequest, VerifyPaymentRequest, CashPaymentRequest
)
from routers.helpline import (
    create_ticket, update_ticket, TicketCreate, TicketUpdate
)
from fastapi import HTTPException, Request

class DummyRequest:
    """Simulates FastAPI Request object for testing upload_file without running a live server."""
    def __init__(self, headers=None, body_bytes=b""):
        self.headers = headers or {}
        self._body = body_bytes
        self.query_params = {}

    async def body(self):
        return self._body

def run_tests():
    db: Session = SessionLocal()
    print("=" * 75, flush=True)
    print("SAKTHI SEVA – DIRECT VERIFICATION TEST: FCM & FIREBASE STORAGE", flush=True)
    print("=" * 75, flush=True)

    try:
        # ── Step 1: Users Setup ───────────────────────────────────────────────
        print("\n[Step 1] Setting up / verifying database test users...", flush=True)
        customer = db.query(User).filter(User.phone_number == "9876543201").first()
        if not customer:
            customer = User(
                id=uuid.uuid4(),
                phone_number="9876543201",
                full_name="Sakthi Customer",
                role=UserRole.customer,
                is_active=True,
                is_verified=True,
                preferred_language="en"
            )
            db.add(customer)
            db.flush()
            cust_prof = CustomerProfile(user_id=customer.id, address="RS Puram, Coimbatore", city="Coimbatore", latitude=11.0168, longitude=76.9558)
            db.add(cust_prof)

        worker = db.query(User).filter(User.phone_number == "9876543235").first()
        if not worker:
            worker = User(
                id=uuid.uuid4(),
                phone_number="9876543235",
                full_name="Kavita Sharma",
                role=UserRole.worker,
                is_active=True,
                is_verified=True,
                preferred_language="ta"
            )
            db.add(worker)
            db.flush()
            w_prof = WorkerProfile(
                user_id=worker.id,
                profession="Plumber",
                service_categories=["Plumbing", "Electrical"],
                skills_description="Plumber & Electrician",
                experience_years=5,
                service_area="Gandhipuram",
                is_available=True,
                latitude=11.0180,
                longitude=76.9600
            )
            db.add(w_prof)

        admin = db.query(User).filter(User.role == UserRole.admin).first()
        if not admin:
            admin = User(
                id=uuid.uuid4(),
                phone_number="9999999999",
                full_name="Cooperative Admin",
                role=UserRole.admin,
                is_active=True,
                is_verified=True,
                preferred_language="en"
            )
            db.add(admin)

        helpline = db.query(User).filter(User.role == UserRole.helpline).first()
        if not helpline:
            helpline = User(
                id=uuid.uuid4(),
                phone_number="8888888888",
                full_name="Helpline Agent",
                role=UserRole.helpline,
                is_active=True,
                is_verified=True,
                preferred_language="en"
            )
            db.add(helpline)

        db.commit()
        print(f"✓ Users verified: Customer={customer.full_name}, Worker={worker.full_name}, Admin={admin.full_name}, Helpline={helpline.full_name}", flush=True)

        # ── Test 1: Device Token Management ──────────────────────────────────
        print("\n[Test 1] Testing Device Token Registration & Management...", flush=True)
        token_web = "fcm_token_chrome_web_device_test_12345"
        token_mobile = "fcm_token_android_device_test_67890"

        # 1a. Register Web Token
        res_t1 = save_device_token(DeviceTokenRequest(device_token=token_web, device_type="web"), current_user=customer, db=db)
        assert res_t1["success"] is True
        assert res_t1["is_active"] is True
        print("✓ Web device token registered successfully.", flush=True)

        # 1b. Register Android Token (Multiple devices per user)
        res_t2 = save_device_token(DeviceTokenRequest(device_token=token_mobile, device_type="android"), current_user=customer, db=db)
        assert res_t2["success"] is True
        print("✓ Mobile device token registered (Multiple devices supported).", flush=True)

        # 1c. List Tokens
        tokens_list = get_user_device_tokens(current_user=customer, db=db)
        assert len(tokens_list) >= 2, f"Expected >= 2 tokens, got {len(tokens_list)}"
        print(f"✓ Listed {len(tokens_list)} active device tokens for user.", flush=True)

        # 1d. Token Refresh / Re-registration (No duplicate active tokens)
        save_device_token(DeviceTokenRequest(device_token=token_web, device_type="web"), current_user=customer, db=db)
        active_t1_count = db.query(DeviceToken).filter(DeviceToken.user_id == customer.id, DeviceToken.device_token == token_web, DeviceToken.is_active == True).count()
        assert active_t1_count == 1, "Duplicate active token detected!"
        print("✓ Idempotent token refresh verified (No duplicates).", flush=True)

        # 1e. Deactivate Token on Logout
        res_del = delete_device_token(RemoveTokenRequest(device_token=token_web), current_user=customer, db=db)
        assert res_del["success"] is True
        t1_db = db.query(DeviceToken).filter(DeviceToken.user_id == customer.id, DeviceToken.device_token == token_web).first()
        assert t1_db.is_active is False
        print("✓ Token deactivated on logout successfully.", flush=True)

        # Reactivate for subsequent tests
        save_device_token(DeviceTokenRequest(device_token=token_web, device_type="web"), current_user=customer, db=db)
        save_device_token(DeviceTokenRequest(device_token="fcm_worker_kavita_tok_001", device_type="android"), current_user=worker, db=db)

        # ── Test 2: In-App & FCM Push Notifications ──────────────────────────
        print("\n[Test 2] Testing Notification History & Read/Unread Status...", flush=True)
        # Create notification for customer
        notif = create_notification(
            db=db,
            user_id=customer.id,
            event_key="payment_confirmation",
            context={"amount": "343", "booking_id": "test_bk_01"},
            override_title="Payment Received",
            override_body="Payment of ₹343 secured in escrow."
        )
        assert notif.id is not None
        assert notif.delivery_status in ["delivered", "skipped"]
        print(f"✓ Notification persisted: ID={notif.id}, DeliveryStatus={notif.delivery_status}", flush=True)

        # Fetch notifications
        my_notifs = get_my_notifications(unread_only=False, limit=50, offset=0, current_user=customer, db=db)
        assert len(my_notifs) > 0
        assert any(n["id"] == str(notif.id) for n in my_notifs)
        print(f"✓ Retrieved {len(my_notifs)} notifications from history.", flush=True)

        # Unread count
        unread = get_unread_count(current_user=customer, db=db)["unread_count"]
        assert unread > 0
        print(f"✓ Unread count verified: {unread}", flush=True)

        # Mark single as read
        mark_as_read(notification_id=notif.id, current_user=customer, db=db)
        db.expire_all()
        assert db.query(Notification).filter(Notification.id == notif.id).first().is_read is True
        print("✓ Marked single notification as read.", flush=True)

        # Mark all as read
        mark_all_as_read(current_user=customer, db=db)
        unread_after = get_unread_count(current_user=customer, db=db)["unread_count"]
        assert unread_after == 0
        print("✓ Marked all notifications as read (Unread count = 0).", flush=True)

        # ── Test 3: Firebase Storage Upload & Access Control ──────────────────
        print("\n[Test 3] Testing Firebase Storage Upload & Security Authorization...", flush=True)
        # 3a. Upload Worker Skill Certificate
        cert_bytes = b"%PDF-1.4 ... Verified Plumber Skill Assessment Record for Kavita Sharma ..."
        upload_res = process_file_upload(
            file_bytes=cert_bytes,
            original_name="plumber_trade_cert.pdf",
            content_type="application/pdf",
            file_type="skill_certificate",
            category="worker",
            is_private=True,
            current_user=worker,
            db=db
        )
        assert upload_res["success"] is True
        assert upload_res["is_private"] is True
        cert_file_id = uuid.UUID(upload_res["file_id"])
        print(f"✓ Worker skill certificate uploaded: path='{upload_res['storage_path']}' (ID: {str(cert_file_id)[:8]}...)", flush=True)

        # 3b. Validate file extension (Reject .exe)
        try:
            process_file_upload(
                file_bytes=b"TVqQAAMAAAAEAAAA//8A",
                original_name="virus.exe",
                content_type="application/octet-stream",
                file_type="other",
                category="worker",
                is_private=True,
                current_user=worker,
                db=db
            )
            assert False, "Should have rejected .exe extension!"
        except HTTPException as he:
            assert he.status_code == 400
            print("✓ Invalid file extension (.exe) rejected with HTTP 400.", flush=True)

        # 3c. Authorization Check: Worker (Owner) can view certificate
        owner_details = get_file_details(file_id=cert_file_id, current_user=worker, db=db)
        assert owner_details["storage_path"] == upload_res["storage_path"]
        assert "signed_url" in owner_details
        print("✓ Owner (Worker) retrieved signed URL for private certificate.", flush=True)

        # 3d. Authorization Check: Admin can view certificate
        admin_details = get_file_details(file_id=cert_file_id, current_user=admin, db=db)
        assert admin_details["storage_path"] == upload_res["storage_path"]
        print("✓ Admin retrieved signed URL for worker's certificate.", flush=True)

        # 3e. Authorization Check: Unauthorized customer is REJECTED (HTTP 403)
        try:
            get_file_details(file_id=cert_file_id, current_user=customer, db=db)
            assert False, "Unauthorized customer should not be able to view private worker document!"
        except HTTPException as he:
            assert he.status_code == 403
            print("✓ Unauthorized customer denied access to private worker document (HTTP 403).", flush=True)

        # 3f. File Download Stream
        dl_resp = download_file(file_id=cert_file_id, current_user=worker, db=db)
        assert len(dl_resp.body) == len(cert_bytes)
        print("✓ Document stream download verified with exact byte length.", flush=True)

        # 3g. Document Soft-Deletion with Audit Log
        del_res = delete_file(file_id=cert_file_id, current_user=worker, db=db)
        assert del_res["success"] is True
        db.expire_all()
        assert db.query(StoredFile).filter(StoredFile.id == cert_file_id).first().is_active is False
        audit = db.query(AuditLog).filter(AuditLog.action == "FILE_DELETE", AuditLog.actor_id == str(worker.id)).first()
        assert audit is not None
        print("✓ Document soft-deletion & Audit Log record verified.", flush=True)

        # ── Test 4: End-to-End Booking Lifecycle Notifications ────────────────
        print("\n[Test 4] Testing Booking Push Notifications...", flush=True)
        # Clear/complete any previous active bookings for test worker to allow scheduling
        db.query(ServiceBooking).filter(
            ServiceBooking.worker_id == worker.id,
            ServiceBooking.status.in_([BookingStatus.accepted, BookingStatus.assigned, BookingStatus.in_progress])
        ).update({"status": BookingStatus.completed}, synchronize_session=False)
        db.commit()

        plumb_svc = db.query(Service).filter(Service.category == "Plumbing").first()
        assert plumb_svc is not None

        # Customer creates booking for Kavita Sharma (Plumber)
        bk_req = BookingCreateRequest(
            service_id=plumb_svc.id,
            service_category="Plumbing",
            address="Gandhipuram 3rd St, Coimbatore",
            worker_id=worker.id,
            total_amount=350.0,
            booking_time=datetime.utcnow()
        )
        bk_res = create_booking(req=bk_req, current_user=customer, db=db)
        booking_id = uuid.UUID(bk_res["id"])
        print(f"✓ Booking created #{str(booking_id)[:8]}... for worker Kavita Sharma.", flush=True)

        # Verify Worker received notification in database
        db.expire_all()
        worker_notifs = db.query(Notification).filter(
            Notification.user_id == worker.id,
            Notification.related_booking_id == booking_id
        ).all()
        assert len(worker_notifs) > 0, "Worker should receive booking request notification"
        print(f"✓ Worker received notification: '{worker_notifs[0].title}'", flush=True)

        # Worker accepts booking
        accept_res = accept_booking(booking_id=booking_id, current_user=worker, db=db)
        assert accept_res["status"] in ["accepted", "success"]
        print("✓ Worker accepted booking.", flush=True)

        # Verify Customer received acceptance notification
        db.expire_all()
        cust_notifs = db.query(Notification).filter(
            Notification.user_id == customer.id,
            Notification.related_booking_id == booking_id
        ).all()
        assert any("Worker Confirmed" in n.title or "Accepted" in n.title or "worker_booking_acceptance" in str(n.data) for n in cust_notifs)
        print("✓ Customer received 'Worker Confirmed' notification.", flush=True)

        # ── Test 5: Payment Notifications ─────────────────────────────────────
        print("\n[Test 5] Testing Payment Push Notifications...", flush=True)
        # Create payment order
        order_res = create_payment_order(CreateOrderRequest(booking_id=booking_id, amount=350.0), current_user=customer, db=db)
        assert "razorpay_order_id" in order_res

        # Verify Payment
        v_res = verify_payment(
            VerifyPaymentRequest(
                booking_id=booking_id,
                razorpay_order_id=order_res["razorpay_order_id"],
                razorpay_payment_id="pay_test_001",
                razorpay_signature="sandbox_sig"
            ),
            db=db
        )
        assert v_res["status"] == "success"
        print("✓ Payment verified and captured.", flush=True)

        # Verify Customer & Worker notifications
        db.expire_all()
        pay_cust_notifs = db.query(Notification).filter(
            Notification.user_id == customer.id,
            Notification.related_booking_id == booking_id,
            Notification.notification_type == "payment"
        ).all()
        assert len(pay_cust_notifs) > 0
        print(f"✓ Customer received payment confirmation: '{pay_cust_notifs[0].title}'", flush=True)

        pay_worker_notifs = db.query(Notification).filter(
            Notification.user_id == worker.id,
            Notification.related_booking_id == booking_id,
            Notification.notification_type == "payment"
        ).all()
        assert len(pay_worker_notifs) > 0
        print(f"✓ Worker received payment status change: '{pay_worker_notifs[0].title}'", flush=True)

        # ── Test 6: Helpline Ticket Notifications ─────────────────────────────
        print("\n[Test 6] Testing Helpline Support Ticket Notifications...", flush=True)
        ticket_res = create_ticket(
            TicketCreate(subject="Leak repaired cleanly", description="Plumber did a wonderful job on time.", priority="low", booking_id=booking_id),
            current_user=customer,
            db=db
        )
        t_id = ticket_res["id"]
        print(f"✓ Support ticket created #{t_id[:8]}...", flush=True)

        # Check Helpline agent received notification
        db.expire_all()
        h_notifs = db.query(Notification).filter(Notification.user_id == helpline.id).all()
        assert len(h_notifs) > 0
        print(f"✓ Helpline agent received new support request notification: '{h_notifs[-1].title}'", flush=True)

        # ── Test 7: Strict Worker-Service Matching Rules ──────────────────────
        print("\n[Test 7] Testing Strict Service-to-Worker Matching Rules...", flush=True)
        # Kavita Sharma: Plumber (Approved) -> VALID
        is_qual_plumb, _ = validate_worker_qualification(worker, worker.worker_profile, "Plumbing", db=db)
        assert is_qual_plumb is True
        print("✓ Kavita Sharma qualified for Plumbing (Approved skill).", flush=True)

        # Kavita Sharma: Electrician (Approved) -> VALID
        is_qual_elec, _ = validate_worker_qualification(worker, worker.worker_profile, "Electrical work", db=db)
        assert is_qual_elec is True
        print("✓ Kavita Sharma qualified for Electrical work (Approved skill).", flush=True)

        # Kavita Sharma: Caregiver (Pending) -> MUST BE REJECTED
        is_qual_care, reason = validate_worker_qualification(worker, worker.worker_profile, "Caregiver work", db=db)
        assert is_qual_care is False
        print(f"✓ Kavita Sharma REJECTED for Caregiver work: '{reason}'.", flush=True)

        # Arun Kumar: Plumber -> Plumber VALID, Carpenter REJECTED
        arun = db.query(User).filter(User.full_name == "Arun Kumar").first()
        if arun and arun.worker_profile:
            is_arun_plumb, _ = validate_worker_qualification(arun, arun.worker_profile, "Plumbing work", db=db)
            assert is_arun_plumb is True
            is_arun_carp, carp_reason = validate_worker_qualification(arun, arun.worker_profile, "Carpenter work", db=db)
            assert is_arun_carp is False
            print(f"✓ Arun Kumar Plumber verified: Plumbing=VALID, Carpenter=REJECTED ('{carp_reason}').", flush=True)

        print("\n" + "=" * 75, flush=True)
        print("ALL 7 TEST SUITES PASSED FLAWLESSLY! (100% SUCCESS)", flush=True)
        print("=" * 75, flush=True)

    finally:
        db.close()

if __name__ == "__main__":
    run_tests()
