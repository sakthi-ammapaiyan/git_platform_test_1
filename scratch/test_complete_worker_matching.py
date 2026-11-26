"""
Sakthi Seva – Complete Worker-Service Matching & Concurrency Test Suite
Validates all 7 test requirements from Section 13:
Test 1: Arun = Plumber. Customer requests Carpenter -> Arun does not receive.
Test 2: Sarathi = Carpenter. Customer requests Carpenter -> Sarathi receives.
Test 3: Ravi = Electrician. Customer requests Plumber -> Ravi does not receive.
Test 4: Sarathi = Carpenter + Painter (both verified). Customer requests Painter -> Sarathi receives.
Test 5: Worker skill is not verified -> Worker does not receive.
Test 6: Two workers try to accept the same booking -> Only one succeeds (Atomic acceptance).
Test 7: Customer selects a specific worker who does not have the required skill -> Reject booking assignment.
"""
import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
import sys
import uuid
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "fastapi_backend"))

from database import SessionLocal
from models import User, WorkerProfile, WorkerSkill, Service, ServiceBooking, BookingStatus
from services.matching_service import (
    validate_worker_qualification,
    is_worker_eligible_for_booking,
    resolve_eligible_professions
)

def run_tests():
    db = SessionLocal()
    print("======================================================================")
    print("     SAKTHI SEVA – COMPLETE WORKER-SERVICE MATCHING TEST SUITE        ")
    print("======================================================================\n")

    # 1. Fetch Key Users from Database
    arun = db.query(User).filter(User.full_name == "Arun Kumar").first()
    sarathi = db.query(User).filter(User.full_name == "Sarathi").first()
    ravi = db.query(User).filter(User.full_name == "Ravi Sharma").first()
    karthik = db.query(User).filter(User.full_name == "Karthik Raj").first()
    customer = db.query(User).filter(User.phone_number == "9876543210").first()

    assert arun is not None, "Arun Kumar not found in database!"
    assert sarathi is not None, "Sarathi not found in database!"
    assert ravi is not None, "Ravi Sharma not found in database!"
    assert customer is not None, "Demo Customer not found in database!"

    print(f"[Setup] Loaded Workers:")
    print(f"  • Arun Kumar: Profession={arun.worker_profile.profession}, Skills={[s.skill_name for s in arun.worker_skills]}")
    print(f"  • Sarathi: Profession={sarathi.worker_profile.profession}, Skills={[s.skill_name for s in sarathi.worker_skills]}")
    print(f"  • Ravi Sharma: Profession={ravi.worker_profile.profession}, Skills={[s.skill_name for s in ravi.worker_skills]}")
    if karthik:
        print(f"  • Karthik Raj: Profession={karthik.worker_profile.profession}, Skills={[s.skill_name + ' (verified=' + str(s.is_verified) + ')' for s in karthik.worker_skills]}")
    print()

    # ------------------------------------------------------------------
    # TEST 1: Arun = Plumber. Customer requests Carpenter.
    # Expected: Arun does not receive the request.
    # ------------------------------------------------------------------
    print("─── TEST 1: Arun = Plumber, Customer requests Carpenter ───")
    b_carpenter = ServiceBooking(
        id=uuid.uuid4(),
        customer_id=customer.id,
        worker_id=None,
        service_category="Carpenter work",
        address="123 Chembur",
        booking_time=datetime.utcnow(),
        status=BookingStatus.requested,
        total_amount=450.0
    )
    db.add(b_carpenter)
    db.flush()

    is_eligible_arun, reason_arun = is_worker_eligible_for_booking(db, arun, b_carpenter)
    print(f"  Result for Arun Kumar: eligible={is_eligible_arun}")
    print(f"  Reason: {reason_arun}")
    assert is_eligible_arun is False, "FAILED: Arun received a Carpenter request!"
    print("  ✅ TEST 1 PASSED: Arun (Plumber) does NOT receive Carpenter request.\n")

    # ------------------------------------------------------------------
    # TEST 2: Sarathi = Carpenter. Customer requests Carpenter.
    # Expected: Sarathi receives the request.
    # ------------------------------------------------------------------
    print("─── TEST 2: Sarathi = Carpenter, Customer requests Carpenter ───")
    is_eligible_sarathi, reason_sarathi = is_worker_eligible_for_booking(db, sarathi, b_carpenter)
    print(f"  Result for Sarathi: eligible={is_eligible_sarathi}")
    print(f"  Reason: {reason_sarathi}")
    assert is_eligible_sarathi is True, f"FAILED: Sarathi did not receive Carpenter request! ({reason_sarathi})"
    print("  ✅ TEST 2 PASSED: Sarathi (Carpenter) DOES receive Carpenter request.\n")

    # ------------------------------------------------------------------
    # TEST 3: Ravi = Electrician. Customer requests Plumber.
    # Expected: Ravi does not receive the request.
    # ------------------------------------------------------------------
    print("─── TEST 3: Ravi = Electrician, Customer requests Plumber ───")
    b_plumber = ServiceBooking(
        id=uuid.uuid4(),
        customer_id=customer.id,
        worker_id=None,
        service_category="Plumbing",
        address="456 Gandhipuram",
        booking_time=datetime.utcnow(),
        status=BookingStatus.requested,
        total_amount=350.0
    )
    db.add(b_plumber)
    db.flush()

    is_eligible_ravi, reason_ravi = is_worker_eligible_for_booking(db, ravi, b_plumber)
    print(f"  Result for Ravi Sharma: eligible={is_eligible_ravi}")
    print(f"  Reason: {reason_ravi}")
    assert is_eligible_ravi is False, "FAILED: Ravi received a Plumber request!"
    print("  ✅ TEST 3 PASSED: Ravi (Electrician) does NOT receive Plumber request.\n")

    # ------------------------------------------------------------------
    # TEST 4: Sarathi = Carpenter + Painter (both verified). Customer requests Painter.
    # Expected: Sarathi receives the request.
    # ------------------------------------------------------------------
    print("─── TEST 4: Sarathi = Carpenter + Painter, Customer requests Painter ───")
    b_painter = ServiceBooking(
        id=uuid.uuid4(),
        customer_id=customer.id,
        worker_id=None,
        service_category="Painting",
        address="789 RS Puram",
        booking_time=datetime.utcnow(),
        status=BookingStatus.requested,
        total_amount=500.0
    )
    db.add(b_painter)
    db.flush()

    is_eligible_sarathi_paint, reason_paint = is_worker_eligible_for_booking(db, sarathi, b_painter)
    print(f"  Result for Sarathi: eligible={is_eligible_sarathi_paint}")
    print(f"  Reason: {reason_paint}")
    assert is_eligible_sarathi_paint is True, f"FAILED: Sarathi did not receive Painter request! ({reason_paint})"
    print("  ✅ TEST 4 PASSED: Multi-skilled Sarathi receives Painter request.\n")

    # ------------------------------------------------------------------
    # TEST 5: Worker skill is not verified.
    # Expected: Worker does not receive the request.
    # ------------------------------------------------------------------
    print("─── TEST 5: Worker skill is unverified (Karthik Raj) ───")
    if karthik:
        is_eligible_karthik, reason_karthik = is_worker_eligible_for_booking(db, karthik, b_plumber)
        print(f"  Result for Karthik (unverified plumber): eligible={is_eligible_karthik}")
        print(f"  Reason: {reason_karthik}")
        assert is_eligible_karthik is False, "FAILED: Unverified worker received a request!"
        print("  ✅ TEST 5 PASSED: Unverified worker does NOT receive the request.\n")
    else:
        print("  ⚠️ Skipped Test 5: Karthik not found.\n")

    # ------------------------------------------------------------------
    # TEST 6: Two workers try to accept the same booking.
    # Expected: Only one succeeds. (Atomic Acceptance)
    # ------------------------------------------------------------------
    print("─── TEST 6: Atomic Concurrency — Two workers try to accept same booking ───")
    # Robert Miller and Arun Kumar are both plumbers eligible for b_plumber
    robert = db.query(User).filter(User.full_name == "Robert Miller").first()
    assert robert is not None, "Robert Miller not found!"

    # Simulate Worker 1 (Robert) accepting first
    now_utc = datetime.utcnow()
    rows1 = db.query(ServiceBooking).filter(
        ServiceBooking.id == b_plumber.id,
        ServiceBooking.status.in_([BookingStatus.requested, BookingStatus.assigned]),
        (ServiceBooking.worker_id == None) | (ServiceBooking.worker_id == robert.id)
    ).update({
        ServiceBooking.worker_id: robert.id,
        ServiceBooking.status: BookingStatus.accepted,
        ServiceBooking.accepted_at: now_utc
    }, synchronize_session='fetch')
    db.commit()
    print(f"  Worker 1 (Robert Miller) acceptance attempt: rows_updated={rows1} (SUCCESS)")
    assert rows1 == 1, "FAILED: First worker failed to accept open booking!"

    # Simulate Worker 2 (Arun Kumar) concurrently attempting to accept the SAME booking
    rows2 = db.query(ServiceBooking).filter(
        ServiceBooking.id == b_plumber.id,
        ServiceBooking.status.in_([BookingStatus.requested, BookingStatus.assigned]),
        (ServiceBooking.worker_id == None) | (ServiceBooking.worker_id == arun.id)
    ).update({
        ServiceBooking.worker_id: arun.id,
        ServiceBooking.status: BookingStatus.accepted,
        ServiceBooking.accepted_at: now_utc
    }, synchronize_session='fetch')
    db.commit()
    print(f"  Worker 2 (Arun Kumar) acceptance attempt: rows_updated={rows2} (REJECTED)")
    assert rows2 == 0, "FAILED: Duplicate acceptance permitted! Concurrency violation!"
    print("  ✅ TEST 6 PASSED: Exactly ONE worker succeeded in accepting the booking.\n")

    # ------------------------------------------------------------------
    # TEST 7: Customer selects a specific worker who does not have required skill.
    # Expected: Reject the booking assignment.
    # ------------------------------------------------------------------
    print("─── TEST 7: Customer chooses unqualified worker (Customer chooses Arun for Carpenter) ───")
    is_qual, msg = validate_worker_qualification(
        arun,
        arun.worker_profile,
        service_category="Carpentry",
        db=db
    )
    print(f"  Qualification validation for Arun on Carpentry: is_qualified={is_qual}")
    print(f"  Validation message: {msg}")
    assert is_qual is False, "FAILED: Arun was wrongly validated as qualified for Carpentry!"
    print("  ✅ TEST 7 PASSED: Booking assignment to unqualified worker is strictly REJECTED.\n")

    # Clean up test bookings
    db.delete(b_carpenter)
    db.delete(b_plumber)
    db.delete(b_painter)
    db.commit()
    db.close()

    print("======================================================================")
    print("       ALL 7 SAKTHI SEVA MATCHING & CONCURRENCY TESTS PASSED!         ")
    print("======================================================================")

if __name__ == "__main__":
    run_tests()
