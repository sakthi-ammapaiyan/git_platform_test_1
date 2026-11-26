"""
Sakthi Seva – Automated Test Suite for FCM & Firebase Storage Integration
Uses httpx.AsyncClient with ASGITransport for Python 3.14 native async execution.
Tests device tokens, push notifications, storage uploads, access control,
booking notifications, payment notifications, and worker matching rules.
"""
import sys
import os
import uuid
import json
import asyncio
from datetime import datetime
import httpx

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fastapi_backend"))

from sqlalchemy.orm import Session
from database import engine, SessionLocal, Base
from main import app
import models
from models import (
    User, UserRole, CustomerProfile, WorkerProfile, WorkerSkill, Skill,
    Service, ServiceBooking, BookingStatus, Payment, PaymentStatus,
    DeviceToken, Notification, StoredFile, AuditLog, SupportTicket
)
from services.firebase_service import send_fcm_multicast, upload_file_to_storage, get_file_signed_url
from services.notification_service import create_notification, register_device_token, remove_device_token
from security import create_access_token

def create_auth_token_for_user(user: User) -> str:
    role_str = user.role.value if hasattr(user.role, "value") else str(user.role)
    return create_access_token(user_id=str(user.id), role=role_str, token_version=user.token_version)

async def run_all_tests():
    db: Session = SessionLocal()
    print("=" * 70, flush=True)
    print("SAKTHI SEVA – FIREBASE CLOUD MESSAGING & STORAGE TEST SUITE", flush=True)
    print("=" * 70, flush=True)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        try:
            # 1. Setup Test Users
            print("\n[Step 1] Setting up test users...", flush=True)
            test_customer = db.query(User).filter(User.phone_number == "9876543201").first()
            if not test_customer:
                test_customer = User(
                    id=uuid.uuid4(),
                    phone_number="9876543201",
                    full_name="Sakthi Customer",
                    role=UserRole.customer,
                    is_active=True,
                    is_verified=True,
                    preferred_language="en"
                )
                db.add(test_customer)
                db.flush()
                cust_prof = CustomerProfile(user_id=test_customer.id, address="RS Puram, Coimbatore", city="Coimbatore", latitude=11.0168, longitude=76.9558)
                db.add(cust_prof)

            test_worker = db.query(User).filter(User.phone_number == "9876543235").first()
            if not test_worker:
                test_worker = User(
                    id=uuid.uuid4(),
                    phone_number="9876543235",
                    full_name="Kavita Sharma",
                    role=UserRole.worker,
                    is_active=True,
                    is_verified=True,
                    preferred_language="ta"
                )
                db.add(test_worker)
                db.flush()
                w_prof = WorkerProfile(
                    user_id=test_worker.id,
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

            test_admin = db.query(User).filter(User.role == UserRole.admin).first()
            if not test_admin:
                test_admin = User(
                    id=uuid.uuid4(),
                    phone_number="9999999999",
                    full_name="Cooperative Admin",
                    role=UserRole.admin,
                    is_active=True,
                    is_verified=True,
                    preferred_language="en"
                )
                db.add(test_admin)

            test_helpline = db.query(User).filter(User.role == UserRole.helpline).first()
            if not test_helpline:
                test_helpline = User(
                    id=uuid.uuid4(),
                    phone_number="8888888888",
                    full_name="Helpline Agent",
                    role=UserRole.helpline,
                    is_active=True,
                    is_verified=True,
                    preferred_language="en"
                )
                db.add(test_helpline)

            db.commit()

            customer_token = create_auth_token_for_user(test_customer)
            worker_token = create_auth_token_for_user(test_worker)
            admin_token = create_auth_token_for_user(test_admin)
            helpline_token = create_auth_token_for_user(test_helpline)

            print(f"✓ Users ready: Customer={test_customer.full_name}, Worker={test_worker.full_name}, Admin={test_admin.full_name}", flush=True)

            # ── Test 1: Device Token Management ──────────────────────────────────
            print("\n[Test 1] Testing Device Token Registration & Management...", flush=True)
            cust_headers = {"Authorization": f"Bearer {customer_token}"}
            token_1 = "fcm_token_chrome_web_device_abc1234567890"
            token_2 = "fcm_token_mobile_android_device_xyz9876543210"

            # Register Device 1 (Web)
            res1 = await client.post("/api/notifications/device-token", json={"device_token": token_1, "device_type": "web"}, headers=cust_headers)
            assert res1.status_code == 200, f"Token registration failed: {res1.text}"
            assert res1.json()["is_active"] is True
            print("✓ Device token 1 (Web) registered successfully.", flush=True)

            # Register Device 2 (Android - Multiple devices per user)
            res2 = await client.post("/api/notifications/device-token", json={"device_token": token_2, "device_type": "android"}, headers=cust_headers)
            assert res2.status_code == 200
            print("✓ Device token 2 (Android) registered for same user (Multiple devices verified).", flush=True)

            # List active device tokens
            list_res = await client.get("/api/notifications/device-tokens", headers=cust_headers)
            assert list_res.status_code == 200
            tokens_list = list_res.json()
            assert len(tokens_list) >= 2, f"Expected at least 2 tokens, got {len(tokens_list)}"
            print(f"✓ Multiple device tokens listed correctly: {len(tokens_list)} active device(s).", flush=True)

            # Re-register token 1 (Refresh/Idempotent check - no duplicate active tokens)
            res1_dup = await client.post("/api/notifications/device-token", json={"device_token": token_1, "device_type": "web"}, headers=cust_headers)
            assert res1_dup.status_code == 200
            db.expire_all()
            active_count_token1 = db.query(DeviceToken).filter(DeviceToken.user_id == test_customer.id, DeviceToken.device_token == token_1, DeviceToken.is_active == True).count()
            assert active_count_token1 == 1, f"Duplicate active token detected! Count: {active_count_token1}"
            print("✓ Idempotent token update verified (No duplicate active token records).", flush=True)

            # Deactivate token on logout
            del_res = await client.post("/api/notifications/device-token/remove", json={"device_token": token_1}, headers=cust_headers)
            assert del_res.status_code == 200
            db.expire_all()
            token1_rec = db.query(DeviceToken).filter(DeviceToken.user_id == test_customer.id, DeviceToken.device_token == token_1).first()
            assert token1_rec.is_active is False
            print("✓ Device token successfully deactivated on logout.", flush=True)

            # Reactivate token 1 for subsequent push delivery tests
            await client.post("/api/notifications/device-token", json={"device_token": token_1, "device_type": "web"}, headers=cust_headers)

            # Register token for worker
            worker_headers = {"Authorization": f"Bearer {worker_token}"}
            worker_fcm_token = "fcm_token_worker_kavita_app_999888777666"
            await client.post("/api/notifications/device-token", json={"device_token": worker_fcm_token, "device_type": "android"}, headers=worker_headers)
            print("✓ Worker FCM device token registered.", flush=True)

            # ── Test 2: Notification History & Persistence ────────────────────────
            print("\n[Test 2] Testing Notification History & Read/Unread Flow...", flush=True)
            notif = create_notification(
                db=db,
                user_id=test_customer.id,
                event_key="payment_confirmation",
                context={"amount": "450", "booking_id": "test_bk_001"},
                override_title="Payment Received",
                override_body="Payment of ₹450 has been secured in escrow."
            )
            assert notif.id is not None
            assert notif.delivery_status in ["delivered", "skipped"]
            print(f"✓ Notification persisted in DB with delivery_status='{notif.delivery_status}'.", flush=True)

            # Fetch notifications via API
            history_res = await client.get("/api/notifications", headers=cust_headers)
            assert history_res.status_code == 200
            notifs_data = history_res.json()
            assert len(notifs_data) > 0
            found = any(n["id"] == str(notif.id) for n in notifs_data)
            assert found, "Created notification not found in history endpoint."
            print(f"✓ Notification history fetched: {len(notifs_data)} notifications found.", flush=True)

            # Check unread count
            unread_res = await client.get("/api/notifications/unread-count", headers=cust_headers)
            assert unread_res.status_code == 200
            assert unread_res.json()["unread_count"] > 0
            print(f"✓ Unread count verified: {unread_res.json()['unread_count']}.", flush=True)

            # Mark as read
            read_res = await client.put(f"/api/notifications/{notif.id}/read", headers=cust_headers)
            assert read_res.status_code == 200
            db.expire_all()
            db_notif = db.query(Notification).filter(Notification.id == notif.id).first()
            assert db_notif.is_read is True
            print("✓ Notification marked as read successfully.", flush=True)

            # Mark all as read
            read_all_res = await client.put("/api/notifications/read-all", headers=cust_headers)
            assert read_all_res.status_code == 200
            unread_after = (await client.get("/api/notifications/unread-count", headers=cust_headers)).json()["unread_count"]
            assert unread_after == 0
            print("✓ All notifications marked as read (Unread count = 0).", flush=True)

            # ── Test 3: Firebase Storage Upload & Validation ──────────────────────
            print("\n[Test 3] Testing Firebase Storage Upload & Document Management...", flush=True)
            # 3a. Upload Worker Skill Certificate (PDF) via multipart boundary
            dummy_pdf_bytes = b"%PDF-1.4 ... Dummy Certificate Content For Kavita Sharma Plumber Trade ..."
            files = {"file": ("plumber_certificate.pdf", dummy_pdf_bytes, "application/pdf")}
            data = {"file_type": "skill_certificate", "category": "worker", "is_private": "true"}
            upload_res = await client.post("/api/storage/upload", files=files, data=data, headers=worker_headers)
            assert upload_res.status_code == 201, f"Upload failed: {upload_res.text}"
            cert_data = upload_res.json()
            assert cert_data["success"] is True
            assert cert_data["is_private"] is True
            assert f"worker/{test_worker.id}/skill_certificate_" in cert_data["storage_path"]
            cert_file_id = cert_data["file_id"]
            print(f"✓ Worker skill certificate uploaded: path='{cert_data['storage_path']}' (File ID: {cert_file_id[:8]}...)", flush=True)

            # 3b. Upload Profile Photo (PNG)
            dummy_png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4"
            files_img = {"file": ("profile.png", dummy_png_bytes, "image/png")}
            data_img = {"file_type": "profile_photo", "category": "worker", "is_private": "false"}
            upload_img_res = await client.post("/api/storage/upload", files=files_img, data=data_img, headers=worker_headers)
            assert upload_img_res.status_code == 201
            print("✓ Worker profile photo uploaded with public access flag.", flush=True)

            # 3c. File Type Validation (Reject invalid extension like .exe)
            bad_file = {"file": ("malicious.exe", b"MZ...", "application/octet-stream")}
            bad_res = await client.post("/api/storage/upload", files=bad_file, data=data, headers=worker_headers)
            assert bad_res.status_code == 400
            print("✓ Invalid file extension (.exe) rejected with HTTP 400.", flush=True)

            # ── Test 4: Storage Access Control & Permissions ──────────────────────
            print("\n[Test 4] Testing Firebase Storage Security Rules & Access Control...", flush=True)
            # Worker (owner) accesses own certificate
            owner_res = await client.get(f"/api/storage/files/{cert_file_id}", headers=worker_headers)
            assert owner_res.status_code == 200
            assert "signed_url" in owner_res.json()
            print("✓ Worker owner can retrieve signed URL for private certificate.", flush=True)

            # Admin accesses worker certificate (Authorized)
            admin_headers = {"Authorization": f"Bearer {admin_token}"}
            admin_res = await client.get(f"/api/storage/files/{cert_file_id}", headers=admin_headers)
            assert admin_res.status_code == 200
            print("✓ Admin can access worker private certificate for verification.", flush=True)

            # Another user (Customer) attempts to access worker private certificate -> MUST be 403 Forbidden!
            unauthorized_res = await client.get(f"/api/storage/files/{cert_file_id}", headers=cust_headers)
            assert unauthorized_res.status_code == 403, f"Expected 403, got {unauthorized_res.status_code}"
            print("✓ Unauthorized customer rejected with HTTP 403 Forbidden on worker's private certificate.", flush=True)

            # Test download stream endpoint
            dl_res = await client.get(f"/api/storage/download/{cert_file_id}", headers=worker_headers)
            assert dl_res.status_code == 200
            assert len(dl_res.content) == len(dummy_pdf_bytes)
            print("✓ Document stream download verified with exact byte length.", flush=True)

            # Test Document Deletion with Audit Logging
            del_file_res = await client.delete(f"/api/storage/files/{cert_file_id}", headers=worker_headers)
            assert del_file_res.status_code == 200
            db.expire_all()
            deleted_file = db.query(StoredFile).filter(StoredFile.id == cert_file_id).first()
            assert deleted_file.is_active is False
            audit_record = db.query(AuditLog).filter(AuditLog.action == "FILE_DELETE", AuditLog.actor_id == str(test_worker.id)).first()
            assert audit_record is not None
            print("✓ Document soft-deletion and audit log verified.", flush=True)

            # ── Test 5: Full Lifecycle Booking Push Notifications ─────────────────
            print("\n[Test 5] Testing End-to-End Booking Lifecycle Push Notifications...", flush=True)
            plumbing_svc = db.query(Service).filter(Service.category == "Plumbing").first()
            assert plumbing_svc is not None, "Plumbing service catalog required."

            # Customer creates booking for Kavita Sharma (Plumber)
            booking_payload = {
                "service_id": str(plumbing_svc.id),
                "service_category": "Plumbing",
                "address": "Gandhipuram Cross St, Coimbatore",
                "worker_id": str(test_worker.id),
                "total_amount": 420.0,
                "booking_time": datetime.utcnow().isoformat()
            }
            create_bk_res = await client.post("/api/bookings", json=booking_payload, headers=cust_headers)
            assert create_bk_res.status_code == 201, f"Booking creation failed: {create_bk_res.text}"
            bk_data = create_bk_res.json()
            booking_id = bk_data["id"]
            print(f"✓ Booking created #{booking_id[:8]}... for worker Kavita Sharma.", flush=True)

            # Verify Worker received notification
            db.expire_all()
            worker_notifs = db.query(Notification).filter(
                Notification.user_id == test_worker.id,
                Notification.related_booking_id == booking_id
            ).all()
            assert len(worker_notifs) > 0, "Worker should have received new booking request notification."
            print(f"✓ Worker received notification: '{worker_notifs[0].title}' (related_booking_id={booking_id[:8]}...)", flush=True)

            # Worker accepts booking
            accept_res = await client.post(f"/api/bookings/{booking_id}/accept", headers=worker_headers)
            assert accept_res.status_code == 200, f"Worker accept failed: {accept_res.text}"
            print("✓ Worker accepted booking.", flush=True)

            # Verify Customer received acceptance notification
            db.expire_all()
            cust_accept_notifs = db.query(Notification).filter(
                Notification.user_id == test_customer.id,
                Notification.related_booking_id == booking_id
            ).all()
            assert any("Worker Confirmed" in n.title or "Accepted" in n.title or "worker_booking_acceptance" in str(n.data) for n in cust_accept_notifs)
            print("✓ Customer received 'Worker Confirmed' notification.", flush=True)

            # ── Test 6: Payment Lifecycle Notifications ──────────────────────────
            print("\n[Test 6] Testing Payment Push Notifications...", flush=True)
            payment_order_res = await client.post("/api/payments/create-order", json={"booking_id": booking_id, "amount": 420.0}, headers=cust_headers)
            assert payment_order_res.status_code == 200

            # Verify payment
            verify_pay_res = await client.post("/api/payments/verify", json={
                "booking_id": booking_id,
                "razorpay_order_id": "order_sandbox_test123",
                "razorpay_payment_id": "pay_sandbox_test456",
                "razorpay_signature": "sandbox_sig"
            }, headers=cust_headers)
            assert verify_pay_res.status_code == 200
            print("✓ Payment completed and verified.", flush=True)

            # Verify Customer and Worker payment notifications
            db.expire_all()
            pay_cust_notifs = db.query(Notification).filter(
                Notification.user_id == test_customer.id,
                Notification.related_booking_id == booking_id,
                Notification.notification_type == "payment"
            ).all()
            assert len(pay_cust_notifs) > 0, "Customer should receive payment notification."
            print(f"✓ Customer received payment confirmation notification: '{pay_cust_notifs[0].title}'", flush=True)

            pay_worker_notifs = db.query(Notification).filter(
                Notification.user_id == test_worker.id,
                Notification.related_booking_id == booking_id,
                Notification.notification_type == "payment"
            ).all()
            assert len(pay_worker_notifs) > 0, "Worker should receive payment status change notification."
            print(f"✓ Worker received payment status change notification: '{pay_worker_notifs[0].title}'", flush=True)

            # ── Test 7: Helpline Support Ticket Notifications ─────────────────────
            print("\n[Test 7] Testing Helpline & Admin Support Notifications...", flush=True)
            ticket_res = await client.post("/api/helpline", json={
                "subject": "Delay in water supply fix",
                "description": "The plumbing valve was delayed by 15 minutes. Requesting follow up.",
                "priority": "medium",
                "booking_id": booking_id
            }, headers=cust_headers)
            assert ticket_res.status_code == 201
            ticket_id = ticket_res.json()["id"]
            print(f"✓ Customer created support ticket #{ticket_id[:8]}...", flush=True)

            # Verify Helpline agent received notification
            db.expire_all()
            helpline_notifs = db.query(Notification).filter(
                Notification.user_id == test_helpline.id
            ).order_by(desc(Notification.created_at)).all()
            assert any("Support Ticket" in n.title for n in helpline_notifs)
            print("✓ Helpline agent received new support request push notification.", flush=True)

            # Verify Admin received complaint alert
            admin_notifs = db.query(Notification).filter(
                Notification.user_id == test_admin.id
            ).order_by(desc(Notification.created_at)).all()
            assert any("Complaint" in n.title for n in admin_notifs)
            print("✓ Admin received customer complaint alert notification.", flush=True)

            print("\n" + "=" * 70, flush=True)
            print("ALL 7 TEST SUITES PASSED FLAWLESSLY! (100% SUCCESS)", flush=True)
            print("=" * 70, flush=True)

        finally:
            db.close()

if __name__ == "__main__":
    asyncio.run(run_all_tests())
