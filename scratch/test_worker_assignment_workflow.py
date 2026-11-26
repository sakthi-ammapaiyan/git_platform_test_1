"""
Sakthi Seva – End-to-End Test Suite:
1. One Mobile Number – One Account (Strict Duplication & Normalization Check)
2. Correct Worker Selection & Booking Assignment (Sakthi -> Driver -> Sarathi)
3. Worker Request Isolation (Sarathi receives; Karthik Driver does not)
4. Customer Booking History & Timestamp Tracking (IST / UTC Server Timestamps)
5. Worker Lifecycle (Accept, In Progress, Complete, Earnings & Work History Metrics)
6. Overlapping Active Booking Prevention
7. Rejection Workflow with Reason Recording
8. Persistence Across Re-login
"""
import sys
import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
import uuid
from datetime import datetime, date

# Ensure fastapi_backend is on path
backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fastapi_backend')
sys.path.insert(0, backend_dir)

from database import SessionLocal
from models import (
    User, UserRole, CustomerProfile, WorkerProfile,
    ServiceBooking, BookingStatus, BookingStatusHistory
)
from schemas import (
    CustomerRegisterRequest, WorkerRegisterRequest, LoginRequest,
    CheckPhoneRequest
)
from routers.auth import register_customer, register_worker, login, check_phone_number
from routers.bookings import (
    BookingCreateRequest, RejectBookingRequest, CancelBookingRequest,
    create_booking, get_customer_bookings, get_customer_booking_details,
    get_worker_booking_requests, get_worker_work_history,
    accept_booking, reject_booking, start_booking, complete_booking,
    cancel_booking, get_booking_status_history
)
from routers.workers import get_workers_by_category
from security import verify_password

def run_e2e_tests():
    db = SessionLocal()
    print("=" * 70)
    print("  SAKTHI SEVA – END-TO-END WORKER ASSIGNMENT & BOOKING TEST SUITE  ")
    print("=" * 70)

    # ─────────────────────────────────────────────────────────────────
    # STEP 1: Verify Seed Data (Sakthi, Sarathi Driver, Karthik Driver)
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 1] Verifying Seed Accounts...")
    sakthi_user = db.query(User).filter(User.phone_number == '9876543210').first()
    sarathi_user = db.query(User).filter(User.phone_number == '9876543215').first()
    karthik_user = db.query(User).filter(User.phone_number == '9876543216').first()

    assert sakthi_user is not None, "Sakthi (Customer) not found in database!"
    assert sarathi_user is not None, "Sarathi (Driver Worker) not found in database!"
    assert karthik_user is not None, "Karthik (Alternative Driver) not found in database!"

    # Clean up any lingering active test bookings for Sarathi so conflict check starts clean
    db.query(ServiceBooking).filter(
        ServiceBooking.worker_id == sarathi_user.id,
        ServiceBooking.status.in_([BookingStatus.accepted, BookingStatus.in_progress, BookingStatus.requested])
    ).update({"status": BookingStatus.completed, "completed_at": datetime.utcnow()})
    db.commit()

    print(f"  ✓ Sakthi found (ID: {sakthi_user.id}, Role: {sakthi_user.role.value})")
    print(f"  ✓ Sarathi found (ID: {sarathi_user.id}, Role: {sarathi_user.role.value})")
    print(f"  ✓ Karthik Driver found (ID: {karthik_user.id}, Role: {karthik_user.role.value})")

    # ─────────────────────────────────────────────────────────────────
    # STEP 2: One Mobile Number – One Account Duplicate Validation
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 2] Testing One Mobile Number – One Account Enforcement...")
    
    # 2A: Check phone endpoint
    phone_check = check_phone_number(CheckPhoneRequest(phone_number="+91 98765 43210"), db=db)
    assert phone_check.exists is True
    assert phone_check.message == "This mobile number is already registered. Please log in using your existing account."
    print("  ✓ Phone check correctly identified registered Sakthi with exact required message!")

    # 2B: Attempt to register customer with duplicate phone
    try:
        register_customer(CustomerRegisterRequest(
            full_name="Duplicate Sakthi",
            phone_number="9876543210",
            email=f"dup_{uuid.uuid4().hex[:6]}@example.com",
            password="password123",
            confirm_password="password123",
            city="Coimbatore",
            address="Gandhipuram"
        ), db=db)
        assert False, "Should have thrown 409 Conflict for duplicate customer registration!"
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 409
        assert getattr(exc, "detail", "") == "This mobile number is already registered. Please log in using your existing account."
        print("  ✓ Duplicate Customer registration blocked with 409 and exact message.")

    # 2C: Attempt to register worker with duplicate phone (Cross-role validation)
    try:
        register_worker(WorkerRegisterRequest(
            full_name="Worker Sakthi",
            phone_number="+91-98765-43210", # Formatted string normalized
            email=f"dup_work_{uuid.uuid4().hex[:6]}@example.com",
            password="password123",
            confirm_password="password123",
            service_categories=["Driver"],
            skills_description="Professional Driver 10 years experience",
            service_area="Coimbatore Central",
            experience_years=3,
            city="Coimbatore",
            address="Gandhipuram"
        ), db=db)
        assert False, "Should have thrown 409 Conflict for cross-role duplicate worker registration!"
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 409
        assert getattr(exc, "detail", "") == "This mobile number is already registered. Please log in using your existing account."
        print("  ✓ Duplicate Worker registration blocked with 409 and exact message across roles.")

    # ─────────────────────────────────────────────────────────────────
    # STEP 3: Category Browse & Specific Worker Selection (Driver -> Sarathi)
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 3] Testing Category Browse & Worker Disambiguation...")
    drivers = get_workers_by_category(category="Driver", db=db)
    print(f"  ✓ Found {len(drivers)} verified Drivers in cooperative roster:")
    sarathi_found = None
    karthik_found = None
    for d in drivers:
        print(f"    • {d['full_name']} | Digital ID: {d.get('digital_id_number', 'N/A')} | Rating: {d['average_rating']} | Exp: {d['experience_years']} yrs | Available: {d['is_available']}")
        if str(d['worker_id']) == str(sarathi_user.id):
            sarathi_found = d
        if str(d['worker_id']) == str(karthik_user.id):
            karthik_found = d

    assert sarathi_found is not None, "Sarathi must appear in Driver list!"
    assert karthik_found is not None, "Karthik Driver must appear in Driver list!"
    print(f"  ✓ Sakthi specifically selects Sarathi by worker_id: {sarathi_found['worker_id']}")

    # ─────────────────────────────────────────────────────────────────
    # STEP 4: Create Specific Booking & Worker Isolation Test
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 4] Sakthi Books Sarathi (Driver) & Testing Worker Isolation...")
    today_str = date.today().isoformat()
    booking_req = BookingCreateRequest(
        service_category="Driver",
        worker_id=sarathi_user.id,
        service_date=today_str,
        service_time="10:00 AM",
        address="104, Avinashi Road, Coimbatore",
        description="Full day outstation trip to Ooty, need careful professional driver.",
        total_amount=1200.0,
        booking_type="scheduled"
    )

    created_booking = create_booking(booking_req, current_user=sakthi_user, db=db)
    booking_id = created_booking["id"]
    print(f"  ✓ Booking created successfully! ID: #{booking_id[:8].upper()}")
    print(f"    • Assigned Worker ID: {created_booking['worker_id']} ({created_booking['worker_name']})")
    print(f"    • Status: {created_booking['status']}")
    print(f"    • Worker Notified At: {created_booking['worker_notified_at']}")

    # Verify SARATHI receives request in his queue
    sarathi_queue = get_worker_booking_requests(current_user=sarathi_user, db=db)
    sarathi_booking_ids = [b["id"] for b in sarathi_queue]
    assert booking_id in sarathi_booking_ids, "Booking MUST appear in Sarathi's queue!"
    print(f"  ✓ Sarathi Worker Dashboard received request #{booking_id[:8].upper()} in incoming queue!")

    # Verify KARTHIK DRIVER receives ZERO requests for this booking
    karthik_queue = get_worker_booking_requests(current_user=karthik_user, db=db)
    karthik_booking_ids = [b["id"] for b in karthik_queue]
    assert booking_id not in karthik_booking_ids, "Booking MUST NOT appear in Karthik Driver's queue!"
    print("  ✓ Karthik Driver has 0 requests for this booking (Strict Worker Isolation verified)!")

    # ─────────────────────────────────────────────────────────────────
    # STEP 5: Customer History & Server Timestamps Verification
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 5] Checking Customer Booking History...")
    sakthi_history = get_customer_bookings(status_filter=None, current_user=sakthi_user, db=db)
    found_in_history = next((b for b in sakthi_history if b["id"] == booking_id), None)
    assert found_in_history is not None
    assert found_in_history["worker_id"] == str(sarathi_user.id)
    assert found_in_history["worker_name"] == "Sarathi"
    assert found_in_history["created_at"] is not None
    assert found_in_history["worker_notified_at"] is not None
    print(f"  ✓ Customer History record verified:")
    print(f"    • Created At: {found_in_history['created_at']}")
    print(f"    • Worker Notified At: {found_in_history['worker_notified_at']}")
    print(f"    • Assigned Worker: {found_in_history['worker_name']} (ID: {found_in_history['worker_id'][:8]}...)")

    # ─────────────────────────────────────────────────────────────────
    # STEP 6: Worker Lifecycle: Accept -> Overlap Check -> Start -> Complete
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 6] Testing Worker Lifecycle (Accept -> Start -> Complete)...")
    
    # 6A: Sarathi accepts
    accepted = accept_booking(uuid.UUID(booking_id), current_user=sarathi_user, db=db)
    assert accepted["booking_status"] == "accepted"
    assert accepted["booking"]["accepted_at"] is not None
    print(f"  ✓ Sarathi accepted booking at {accepted['booking']['accepted_at']}")

    # 6B: Overlapping booking prevention: Customer tries to book Sarathi again for conflicting schedule
    print("\n  Testing Overlapping Booking Prevention...")
    conflict_req = BookingCreateRequest(
        service_category="Driver",
        worker_id=sarathi_user.id,
        service_date=today_str,
        service_time="10:00 AM",
        address="Cross Cut Road, Coimbatore",
        description="Local city driving",
        total_amount=500.0,
        booking_type="scheduled"
    )
    try:
        create_booking(conflict_req, current_user=sakthi_user, db=db)
        assert False, "Should have thrown 409 Conflict for overlapping active booking!"
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 409
        print(f"  ✓ Overlapping booking blocked with 409 Conflict: {getattr(exc, 'detail', '')}")

    # 6C: Sarathi starts job on-site
    started = start_booking(uuid.UUID(booking_id), current_user=sarathi_user, db=db)
    assert started["booking_status"] == "in_progress"
    assert started["booking"]["started_at"] is not None
    print(f"  ✓ Sarathi started service on-site at {started['booking']['started_at']}")

    # 6D: Sarathi completes job
    completed = complete_booking(uuid.UUID(booking_id), final_amount=1200.0, current_user=sarathi_user, db=db)
    assert completed["booking_status"] == "completed"
    assert completed["booking"]["completed_at"] is not None
    print(f"  ✓ Sarathi completed service at {completed['booking']['completed_at']}")

    # ─────────────────────────────────────────────────────────────────
    # STEP 7: Audit Timeline & Status History Verification
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 7] Verifying Audit Timeline & Transition History...")
    status_history = get_booking_status_history(uuid.UUID(booking_id), current_user=sakthi_user, db=db)
    assert len(status_history) >= 4, f"Expected at least 4 transitions, got {len(status_history)}"
    for idx, sh in enumerate(status_history, 1):
        print(f"    Transition {idx}: {sh['from_status']} -> {sh['to_status']} | At: {sh.get('timestamp') or sh.get('created_at')} | Notes: {sh['notes']}")

    # ─────────────────────────────────────────────────────────────────
    # STEP 8: Worker Work History & 6 KPI Metrics Verification
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 8] Checking Worker Work History & 6 Performance Metrics...")
    work_hist_res = get_worker_work_history(status_filter=None, current_user=sarathi_user, db=db)
    stats = work_hist_res["stats"]
    print("  ✓ Sarathi Work History Metrics:")
    print(f"    1. Total Requests Received : {stats['total_requests_received']}")
    print(f"    2. Accepted Bookings       : {stats['accepted_bookings']}")
    print(f"    3. Rejected Bookings       : {stats['rejected_bookings']}")
    print(f"    4. Completed Jobs          : {stats['completed_jobs']}")
    print(f"    5. Cancelled Bookings      : {stats['cancelled_bookings']}")
    print(f"    6. Total Earnings          : ₹{stats['total_earnings']}")

    assert stats["total_requests_received"] >= 1
    assert stats["accepted_bookings"] >= 1
    assert stats["completed_jobs"] >= 1
    assert stats["total_earnings"] >= 1200.0

    # ─────────────────────────────────────────────────────────────────
    # STEP 9: Rejection Workflow with Reason Recording
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 9] Testing Rejection Workflow with Reason...")
    rej_req = BookingCreateRequest(
        service_category="Driver",
        worker_id=sarathi_user.id,
        service_date=today_str,
        service_time="04:00 PM",
        address="RS Puram, Coimbatore",
        description="Short evening ride",
        total_amount=350.0,
        booking_type="scheduled"
    )
    rej_booking = create_booking(rej_req, current_user=sakthi_user, db=db)
    rej_id = rej_booking["id"]

    # Sarathi rejects with reason
    reason_str = "Vehicle undergoing scheduled service at garage"
    rejected = reject_booking(uuid.UUID(rej_id), req=RejectBookingRequest(reason=reason_str), current_user=sarathi_user, db=db)
    assert rejected["booking_status"] == "rejected"
    assert rejected["booking"]["rejected_at"] is not None
    assert rejected["booking"]["rejection_reason"] == reason_str
    print(f"  ✓ Booking #{rej_id[:8].upper()} declined with reason: '{reason_str}' at {rejected['booking']['rejected_at']}")

    # Verify customer sees rejection in history with reason
    cust_details = get_customer_booking_details(uuid.UUID(rej_id), current_user=sakthi_user, db=db)
    assert cust_details["status"] == "rejected"
    assert cust_details["rejected_at"] is not None
    assert cust_details["rejection_reason"] == reason_str
    print(f"  ✓ Customer modal displays rejection timestamp and reason accurately!")

    # ─────────────────────────────────────────────────────────────────
    # STEP 10: Authentication & Re-login Persistence
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 10] Testing Re-login & Session Persistence...")
    login_sakthi = login(LoginRequest(identifier="9876543210", password="password123"), db=db)
    assert login_sakthi.access_token is not None
    assert login_sakthi.user.role == UserRole.customer
    print(f"  ✓ Sakthi logged in successfully with password! Token issued: {login_sakthi.access_token[:20]}...")

    login_sarathi = login(LoginRequest(identifier="9876543215", password="password123"), db=db)
    assert login_sarathi.access_token is not None
    assert login_sarathi.user.role == UserRole.worker
    print(f"  ✓ Sarathi logged in successfully with password! Token issued: {login_sarathi.access_token[:20]}...")

    # ─────────────────────────────────────────────────────────────────
    # STEP 11: Customer Cancellation with Request Body
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 11] Testing Customer Cancellation with Request Body...")
    can_req = BookingCreateRequest(
        service_category="Driver",
        worker_id=sarathi_user.id,
        service_date=today_str,
        service_time="06:00 PM",
        address="Cross Cut Road, Coimbatore",
        description="Trip cancelled test",
        total_amount=400.0,
        booking_type="scheduled"
    )
    can_b = create_booking(can_req, current_user=sakthi_user, db=db)
    can_id = can_b["id"]

    cancel_res = cancel_booking(
        uuid.UUID(can_id),
        body=CancelBookingRequest(reason="Change of plans - meeting rescheduled"),
        current_user=sakthi_user,
        db=db
    )
    assert cancel_res["status"] == "cancelled"
    assert cancel_res["booking"]["cancellation_reason"] == "Change of plans - meeting rescheduled"
    print(f"  ✓ Booking #{can_id[:8].upper()} cancelled with parsed body reason: '{cancel_res['booking']['cancellation_reason']}'")

    # ─────────────────────────────────────────────────────────────────
    # STEP 12: Admin & Helpline Authentication Verification
    # ─────────────────────────────────────────────────────────────────
    print("\n[STEP 12] Testing Admin & Helpline Role Authentication...")
    admin_login = login(LoginRequest(identifier="9999999999", password="admin123"), db=db)
    assert admin_login.user.role == UserRole.admin
    print(f"  ✓ Admin logged in successfully! Role: {admin_login.user.role.value}")

    helpline_login = login(LoginRequest(identifier="9876543299", password="help123"), db=db)
    assert helpline_login.user.role == UserRole.helpline
    print(f"  ✓ Helpline Officer logged in successfully! Role: {helpline_login.user.role.value}")

    db.close()
    print("\n" + "=" * 70)
    print("  ALL 12 VERIFICATION TESTS PASSED WITH 100% SUCCESS!  ")
    print("=" * 70)

if __name__ == '__main__':
    run_e2e_tests()
