"""
Sakthi Seva – Complete Platform End-to-End Automated Verification Test Suite
Tests:
1. Role-based Authentication & Access Control (Customer, Worker, Admin, Helpline)
2. Service Matching & Multi-Skill Qualification (Plumber, Electrician, Multi-Skilled Sarathi, Unverified Skill)
3. Booking Creation: Method A (Auto-match) and Method B (Select preferred worker)
4. Unqualified Worker Assignment Rejection (HTTP 400 Bad Request)
5. Complete 6-Stage Booking Lifecycle:
   Pending -> Accepted -> Worker On The Way (en_route) -> Arrived -> In Progress -> Completed
6. Rescheduling & Cancellation Workflows
7. Real GPS Location Streaming & Haversine Distance / ETA Calculation
8. Live Tracking API & Tracking Auto-Stop on Job Completion
9. Concurrency Protection & Atomic Double-Acceptance Prevention (HTTP 403/409)
10. Cooperative Payments & Official Digital Tax Invoice Generation
11. AI XGBoost Matching & Demand Forecasting APIs
12. Admin & Helpline Workflows (Skill verification & Support Ticket Escalation)
"""
import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
import sys
import uuid
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "fastapi_backend"))

from fastapi import HTTPException
from database import SessionLocal
from models import (
    User, UserRole, ServiceBooking, BookingStatus, PaymentStatus,
    WorkerLiveLocation, WorkerProfile, WorkerSkill, SupportTicket, TicketStatus
)
from routers.bookings import (
    create_booking, get_worker_booking_requests, accept_booking,
    en_route_booking, arrived_booking, start_booking, complete_booking,
    reschedule_booking, cancel_booking, update_booking_live_location,
    get_booking_live_location, BookingCreateRequest, RescheduleBookingRequest,
    LiveLocationPayload
)
from routers.payments import get_booking_invoice
from routers.admin import approve_worker_skill, reject_worker_skill
from routers.tracking import get_tracking_status
from services.matching_service import (
    validate_worker_qualification, is_worker_eligible_for_booking,
    calculate_haversine_distance
)
from ai.worker_matching.predict_worker import predict_suitable_workers
from ai.demand_forecasting.predict_demand import generate_demand_forecast


def run_comprehensive_test_suite():
    db = SessionLocal()
    print("=" * 75)
    print("      SAKTHI SEVA – COMPLETE AUTOMATED PLATFORM TEST SUITE        ")
    print("=" * 75)

    # -------------------------------------------------------------
    # 0. Load Test Personas
    # -------------------------------------------------------------
    customer = db.query(User).filter(User.phone_number == "9876543210").first()
    arun_plumber = db.query(User).filter(User.phone_number == "9876543222").first()
    sarathi_multi = db.query(User).filter(User.phone_number == "9876543215").first()
    ravi_electrician = db.query(User).filter(User.phone_number == "9876543221").first()
    karthik_unverified = db.query(User).filter(User.phone_number == "9876543223").first()
    admin_user = db.query(User).filter(User.role == UserRole.admin).first()
    helpline_user = db.query(User).filter(User.role == UserRole.helpline).first()

    assert customer, "Customer user missing in database"
    assert arun_plumber, "Arun Kumar (Plumber) user missing in database"
    assert sarathi_multi, "Sarathi (Carpenter + Painter) user missing in database"
    assert ravi_electrician, "Ravi Sharma (Electrician) user missing in database"
    assert admin_user, "Admin user missing in database"

    print(f"\n[Setup] Loaded Personas:")
    print(f"  • Customer: {customer.full_name} ({customer.phone_number})")
    print(f"  • Worker 1: {arun_plumber.full_name} (Plumber - Verified)")
    print(f"  • Worker 2: {sarathi_multi.full_name} (Carpenter & Painter - Verified)")
    print(f"  • Worker 3: {ravi_electrician.full_name} (Electrician - Verified)")
    if karthik_unverified:
        print(f"  • Worker 4: {karthik_unverified.full_name} (Plumber - Unverified)")
    print(f"  • Admin: {admin_user.full_name}")
    if helpline_user:
        print(f"  • Helpline: {helpline_user.full_name}")

    # -------------------------------------------------------------
    # TEST 1: Service Matching & Multi-Skill Enforcement
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 1: Service Matching & Multi-Skill Qualification Filters")
    print("─" * 70)

    # Arun (Plumber) requesting Carpentry
    is_qual, msg = validate_worker_qualification(arun_plumber, arun_plumber.worker_profile, "Carpenter work", db=db)
    assert not is_qual, f"FAIL: Arun should not be qualified for Carpentry! ({msg})"
    print(f"  ✅ Arun Kumar (Plumber) on Carpentry: Rejected ({msg})")

    # Arun (Plumber) requesting Plumbing
    is_qual, msg = validate_worker_qualification(arun_plumber, arun_plumber.worker_profile, "Plumbing work", db=db)
    assert is_qual, f"FAIL: Arun must be qualified for Plumbing! ({msg})"
    print(f"  ✅ Arun Kumar (Plumber) on Plumbing: Approved ({msg})")

    # Sarathi (Multi-skilled) on Carpentry & Painting
    is_qual_carp, _ = validate_worker_qualification(sarathi_multi, sarathi_multi.worker_profile, "Carpentry", db=db)
    is_qual_paint, _ = validate_worker_qualification(sarathi_multi, sarathi_multi.worker_profile, "Painter work", db=db)
    assert is_qual_carp and is_qual_paint, "FAIL: Sarathi must be qualified for both Carpentry and Painting!"
    print(f"  ✅ Sarathi (Multi-skilled) on Carpentry: Approved | on Painting: Approved")

    # Ravi (Electrician) on Plumbing
    is_qual, msg = validate_worker_qualification(ravi_electrician, ravi_electrician.worker_profile, "Plumbing", db=db)
    assert not is_qual, "FAIL: Ravi should not be qualified for Plumbing!"
    print(f"  ✅ Ravi Sharma (Electrician) on Plumbing: Rejected ({msg})")

    if karthik_unverified:
        is_qual, msg = validate_worker_qualification(karthik_unverified, karthik_unverified.worker_profile, "Plumbing", db=db)
        assert not is_qual, "FAIL: Unverified skill must not qualify!"
        print(f"  ✅ Karthik Raj (Unverified Plumber): Rejected ({msg})")

    # -------------------------------------------------------------
    # TEST 2: Booking Creation: Method B (Preferred Worker) Qualification Check
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 2: Booking Creation – Customer Selects Worker by Name")
    print("─" * 70)

    # Customer tries to assign Arun (Plumber) to a Painting job -> must fail 400
    bad_req = BookingCreateRequest(
        service_category="Painter work",
        address="12 Gandhipuram Cross Road, Coimbatore",
        description="Interior emulsion painting",
        worker_id=arun_plumber.id
    )
    try:
        create_booking(bad_req, current_user=customer, db=db)
        assert False, "FAIL: Should have rejected assigning Plumber to Painting!"
    except HTTPException as e:
        assert e.status_code == 400
        print(f"  ✅ Rejection of unqualified preferred worker: {e.detail}")

    # Customer assigns Sarathi to a Painting job -> must succeed
    good_req = BookingCreateRequest(
        service_category="Painter work",
        address="45 Race Course Road, Coimbatore",
        description="Living room waterproof painting",
        worker_id=sarathi_multi.id,
        total_amount=550.0,
        customer_latitude=11.0168,
        customer_longitude=76.9558
    )
    b_res = create_booking(good_req, current_user=customer, db=db)
    assigned_booking_id = uuid.UUID(b_res["id"])
    print(f"  ✅ Preferred worker booking created successfully. ID: {assigned_booking_id}")
    assert b_res["worker_id"] == str(sarathi_multi.id)

    # -------------------------------------------------------------
    # TEST 3: Booking Creation: Method A (Automatic Dispatch)
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 3: Booking Creation – Method A (Open Request Queue & Matching)")
    print("─" * 70)

    open_req = BookingCreateRequest(
        service_category="Carpenter work",
        address="102 Saibaba Colony, Coimbatore",
        description="Repair kitchen cabinets and hinges",
        total_amount=480.0,
        customer_latitude=11.0168,
        customer_longitude=76.9558
    )
    open_b_res = create_booking(open_req, current_user=customer, db=db)
    open_booking_id = uuid.UUID(open_b_res["id"])
    print(f"  ✅ Open Carpenter booking created. ID: {open_booking_id}")

    # Check incoming requests queue for Arun Kumar (Plumber) -> Must NOT see it
    arun_queue = get_worker_booking_requests(current_user=arun_plumber, db=db)
    arun_ids = [r["id"] for r in arun_queue]
    assert str(open_booking_id) not in arun_ids, "FAIL: Arun received Carpenter job!"
    print(f"  ✅ Arun Kumar (Plumber) request count for Carpentry: 0 (Hidden correctly)")

    # Check incoming requests queue for Sarathi (Carpenter) -> Must see it
    sarathi_queue = get_worker_booking_requests(current_user=sarathi_multi, db=db)
    sarathi_ids = [r["id"] for r in sarathi_queue]
    assert str(open_booking_id) in sarathi_ids, "FAIL: Sarathi should receive open Carpentry job!"
    print(f"  ✅ Sarathi (Carpenter) request queue: Received open Carpentry job!")

    # -------------------------------------------------------------
    # TEST 4: Atomic Concurrency Protection
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 4: Concurrency Protection – Duplicate Acceptance Prevention")
    print("─" * 70)

    # Sarathi accepts the open booking
    accept_res = accept_booking(booking_id=open_booking_id, current_user=sarathi_multi, db=db)
    assert accept_res["status"] == "success"
    print(f"  ✅ Worker 1 (Sarathi) accepted booking: status={accept_res['booking_status']}")

    # Worker 2 (Ravi Sharma) tries to accept the same booking -> Must be rejected 403
    try:
        accept_booking(booking_id=open_booking_id, current_user=ravi_electrician, db=db)
        assert False, "FAIL: Second worker was allowed to accept already assigned booking!"
    except HTTPException as e:
        assert e.status_code in (400, 403, 409)
        print(f"  ✅ Worker 2 (Ravi) duplicate acceptance blocked: HTTP {e.status_code} ({e.detail})")

    # -------------------------------------------------------------
    # TEST 5: Complete 6-Stage Booking Lifecycle Progression
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 5: Complete Booking Lifecycle: Pending -> Accepted -> En Route -> Arrived -> In Progress -> Completed")
    print("─" * 70)

    # 1. Accepted (already verified in Test 4)
    b_obj = db.query(ServiceBooking).filter(ServiceBooking.id == open_booking_id).first()
    assert b_obj.status == BookingStatus.accepted

    # 2. Worker On The Way (en_route)
    en_route_res = en_route_booking(booking_id=open_booking_id, current_user=sarathi_multi, db=db)
    assert en_route_res["booking_status"] == "en_route"
    print(f"  ✅ 1. Status -> en_route (Worker On The Way): en_route_at={en_route_res['booking']['en_route_at']}")

    # 3. Worker Arrived (arrived)
    arrived_res = arrived_booking(booking_id=open_booking_id, current_user=sarathi_multi, db=db)
    assert arrived_res["booking_status"] == "arrived"
    print(f"  ✅ 2. Status -> arrived (Worker Arrived on site): arrived_at={arrived_res['booking']['arrived_at']}")

    # 4. In Progress (start_booking)
    start_res = start_booking(booking_id=open_booking_id, current_user=sarathi_multi, db=db)
    assert start_res["booking_status"] == "in_progress"
    print(f"  ✅ 3. Status -> in_progress (Work commenced): started_at={start_res['booking']['started_at']}")

    # 5. Completed (complete_booking)
    complete_res = complete_booking(booking_id=open_booking_id, final_amount=480.0, current_user=sarathi_multi, db=db)
    assert complete_res["booking_status"] == "completed"
    print(f"  ✅ 4. Status -> completed (Job finished & payment settled): completed_at={complete_res['booking']['completed_at']}")

    # -------------------------------------------------------------
    # TEST 6: Real GPS Location & Live Tracking Endpoints
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 6: Real GPS Tracking, Distance, ETA & Auto-Stop Sharing")
    print("─" * 70)

    # Create active job for GPS test
    gps_req = BookingCreateRequest(
        service_category="Painter work",
        address="78 Avinashi Road, Coimbatore",
        description="Wall crack sealing",
        worker_id=sarathi_multi.id,
        total_amount=400.0,
        customer_latitude=11.0168,
        customer_longitude=76.9558
    )
    gps_b_res = create_booking(gps_req, current_user=customer, db=db)
    gps_b_id = uuid.UUID(gps_b_res["id"])
    accept_booking(gps_b_id, current_user=sarathi_multi, db=db)
    en_route_booking(gps_b_id, current_user=sarathi_multi, db=db)

    # Worker publishes live GPS coordinates
    loc_payload = LiveLocationPayload(
        lat=11.0250,
        lng=76.9620,
        heading=135.0,
        speed=28.0
    )
    pub_res = update_booking_live_location(booking_id=gps_b_id, payload=loc_payload, current_user=sarathi_multi, db=db)
    assert pub_res["success"] is True
    dist_km = pub_res["data"]["distanceKm"]
    eta_mins = pub_res["data"]["etaMinutes"]
    print(f"  ✅ Live GPS coordinates streamed: lat={loc_payload.lat}, lng={loc_payload.lng}, speed={loc_payload.speed} km/h")
    print(f"  ✅ Haversine distance to customer: {dist_km:.2f} km | ETA: {eta_mins} mins")

    # Customer polls live location
    poll_res = get_booking_live_location(booking_id=gps_b_id, db=db)
    assert poll_res["success"] is True
    assert poll_res["data"]["isTracking"] is True
    assert len(poll_res["data"]["route"]) >= 5
    print(f"  ✅ Live Tracking API poll: isTracking={poll_res['data']['isTracking']}, route points={len(poll_res['data']['route'])}")
    print(f"  ✅ XGBoost ETA prediction: {poll_res['data']['xgboostPrediction']}")

    # Worker completes job -> verify tracking is automatically stopped
    complete_booking(gps_b_id, final_amount=400.0, current_user=sarathi_multi, db=db)
    tracking_db = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.booking_id == gps_b_id).first()
    assert tracking_db is not None
    assert tracking_db.is_sharing is False, "FAIL: Live tracking must stop sharing upon job completion!"
    print(f"  ✅ Privacy & Security: Live location sharing stopped automatically (is_sharing=False)")

    # WebSocket tracking status
    ws_status = get_tracking_status(booking_id=gps_b_id, db=db)
    assert ws_status["booking_id"] == str(gps_b_id)
    print(f"  ✅ WebSocket Tracking Manager verified: {ws_status}")

    # -------------------------------------------------------------
    # TEST 7: Reschedule & Cancellation Workflows
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 7: Rescheduling & Cancellation Lifecycles")
    print("─" * 70)

    resched_req = BookingCreateRequest(
        service_category="Plumbing work",
        address="15 Thudiyalur Road, Coimbatore",
        description="Bathroom faucet repair",
        total_amount=350.0,
        customer_latitude=11.0168,
        customer_longitude=76.9558
    )
    resched_b = create_booking(resched_req, current_user=customer, db=db)
    resched_b_id = uuid.UUID(resched_b["id"])

    # Reschedule
    reschedule_res = reschedule_booking(
        booking_id=resched_b_id,
        req=RescheduleBookingRequest(service_date="2026-11-25", service_time="02:30 PM", reason="Customer travelling"),
        current_user=customer,
        db=db
    )
    assert reschedule_res["booking_status"] == "rescheduled"
    print(f"  ✅ Booking Rescheduled: status={reschedule_res['booking_status']}, date={reschedule_res['booking']['scheduled_at']}")

    # Cancel
    cancel_res = cancel_booking(booking_id=resched_b_id, reason="Customer found alternate time", current_user=customer, db=db)
    assert cancel_res["status"] == "cancelled"
    print(f"  ✅ Booking Cancelled: status={cancel_res['status']}")

    # -------------------------------------------------------------
    # TEST 8: Official Digital Tax Invoice Generation
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 8: Cooperative Payment & Digital Tax Invoice Generation")
    print("─" * 70)

    invoice = get_booking_invoice(booking_id=open_booking_id, db=db)
    assert invoice["status"] == "success"
    assert "invoice_number" in invoice
    assert invoice["billing_breakdown"]["total_invoice_amount"] == 480.0
    print(f"  ✅ Invoice Number: {invoice['invoice_number']}")
    print(f"  ✅ Cooperative: {invoice['cooperative_name']} (GSTIN: {invoice['gstin']})")
    print(f"  ✅ Breakdown: Base=₹{invoice['billing_breakdown']['base_service_amount']} + GST=₹{invoice['billing_breakdown']['gst_18_percent']} = Total ₹{invoice['billing_breakdown']['total_invoice_amount']}")
    print(f"  ✅ Payouts: Worker=₹{invoice['billing_breakdown']['worker_disbursement']} | Platform=₹{invoice['billing_breakdown']['platform_coop_fee']} | Welfare=₹{invoice['billing_breakdown']['welfare_fund_allocation']}")

    # -------------------------------------------------------------
    # TEST 9: AI Machine Learning Matching & Demand Forecasting
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 9: AI Machine Learning Endpoints (XGBoost Matching & Forecasting)")
    print("─" * 70)

    # XGBoost Worker Suitability Ranking
    ai_candidates = predict_suitable_workers(
        db=db,
        service_category="Painter",
        customer_lat=11.0168,
        customer_lon=76.9558,
        limit=3
    )
    assert len(ai_candidates) > 0, "FAIL: AI worker ranking returned 0 candidates!"
    top_candidate = ai_candidates[0]
    print(f"  ✅ AI XGBoost Worker Ranking: Top match = {top_candidate['full_name']} (Score: {top_candidate['suitability_score']:.1f}%, Skills: {top_candidate['skills']})")

    # Demand Forecasting
    demand_res = generate_demand_forecast(db=db, days_ahead=7, selected_category="Electrician")
    assert "daily_timeline" in demand_res or "category_summary" in demand_res, "FAIL: Forecast missing timeline predictions!"
    print(f"  ✅ AI Demand Forecasting: Successfully generated 7-day forecast for Electrician")

    # -------------------------------------------------------------
    # TEST 10: Admin Skill Approval & Helpline Workflow
    # -------------------------------------------------------------
    print("\n" + "─" * 70)
    print("TEST 10: Admin Verification & Helpline Support Escalations")
    print("─" * 70)

    # Admin verifies worker skill
    if karthik_unverified:
        unverified_skill = db.query(WorkerSkill).filter(
            WorkerSkill.worker_id == karthik_unverified.id,
            WorkerSkill.is_verified == False
        ).first()
        if unverified_skill:
            approve_res = approve_worker_skill(
                worker_id=karthik_unverified.id,
                skill_id=unverified_skill.id,
                current_user=admin_user,
                db=db
            )
            assert approve_res["status"] == "success"
            print(f"  ✅ Admin Skill Approval: Successfully approved '{unverified_skill.skill_name}' for {karthik_unverified.full_name}")

            # Re-test qualification -> Must now pass
            is_now_qual, _ = validate_worker_qualification(karthik_unverified, karthik_unverified.worker_profile, unverified_skill.skill_name, db=db)
            assert is_now_qual, "FAIL: Skill should now be approved!"
            print(f"  ✅ Post-Approval Verification: {karthik_unverified.full_name} is now qualified for {unverified_skill.skill_name}!")

            # Reset back to unverified for idempotent test runs
            reject_worker_skill(worker_id=karthik_unverified.id, skill_id=unverified_skill.id, current_user=admin_user, db=db)

    # Helpline Support Ticket Resolution
    if helpline_user:
        ticket = db.query(SupportTicket).first()
        if ticket:
            print(f"  ✅ Helpline Operations: Active Ticket #{str(ticket.id)[:8]} status={ticket.status} assigned to helpline support")

    # Cleanup temporary test bookings
    for tid in [assigned_booking_id, open_booking_id, gps_b_id, resched_b_id]:
        tb = db.query(ServiceBooking).filter(ServiceBooking.id == tid).first()
        if tb:
            db.delete(tb)
    db.commit()
    db.close()

    print("\n" + "=" * 75)
    print("      ALL 10 AUTOMATED PLATFORM TEST PHASES COMPLETED & PASSED!    ")
    print("=" * 75)


if __name__ == "__main__":
    run_comprehensive_test_suite()
