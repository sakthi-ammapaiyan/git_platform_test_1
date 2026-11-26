"""
Sakthi Seva – Direct Router Function Integration Test
Directly tests:
1. create_booking with unqualified worker -> raises HTTPException 400.
2. create_booking with qualified worker -> creates booking.
3. get_worker_booking_requests for Arun Kumar (Plumber) -> does NOT return Carpenter booking.
4. get_worker_booking_requests for Sarathi (Carpenter + Painter) -> DOES return Carpenter booking.
5. accept_booking for Sarathi -> succeeds.
6. accept_booking for a second worker -> raises HTTPException 409 Conflict.
"""
import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
import sys
import uuid
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "fastapi_backend"))

from fastapi import HTTPException
from database import SessionLocal
from models import User, ServiceBooking, BookingStatus
from routers.bookings import create_booking, get_worker_booking_requests, accept_booking, BookingCreateRequest

def test_direct_routers():
    db = SessionLocal()
    print("======================================================================")
    print("      DIRECT ROUTER FUNCTIONS INTEGRATION & VERIFICATION TEST         ")
    print("======================================================================\n")

    cust = db.query(User).filter(User.phone_number == "9876543210").first()
    arun = db.query(User).filter(User.phone_number == "9876543222").first()
    sarathi = db.query(User).filter(User.phone_number == "9876543215").first()
    ravi = db.query(User).filter(User.phone_number == "9876543221").first()

    # 1. Test create_booking rejection when customer assigns Arun (Plumber) to Carpenter work
    print("1. Testing create_booking: Customer assigns Arun Kumar (Plumber) for Carpenter work...")
    req_bad = BookingCreateRequest(
        service_category="Carpenter work",
        address="100 Gandhipuram, Coimbatore",
        description="Fix wooden dining table",
        worker_id=arun.id
    )
    try:
        create_booking(req_bad, current_user=cust, db=db)
        assert False, "FAILED: create_booking should have raised HTTPException 400!"
    except HTTPException as e:
        assert e.status_code == 400
        print(f"   ✅ PASSED: Correctly raised 400 Bad Request: {e.detail}\n")

    # 2. Test create_booking success when customer creates open Carpenter request
    print("2. Testing create_booking: Open Carpenter request...")
    req_open = BookingCreateRequest(
        service_category="Carpenter work",
        address="200 Saibaba Colony, Coimbatore",
        description="Wardrobe shelf repair",
        total_amount=450.0
    )
    b_res = create_booking(req_open, current_user=cust, db=db)
    b_id = uuid.UUID(b_res["id"])
    print(f"   ✅ Created open Carpenter booking ID: {b_id}\n")

    # 3. Test get_worker_booking_requests for Arun Kumar (Plumber)
    print("3. Testing get_worker_booking_requests for Arun Kumar (Plumber)...")
    arun_requests = get_worker_booking_requests(current_user=arun, db=db)
    arun_b_ids = [r["id"] for r in arun_requests]
    print(f"   Arun requests count: {len(arun_requests)}")
    assert str(b_id) not in arun_b_ids, "FAILED: Arun received Carpenter request!"
    print("   ✅ PASSED: Arun Kumar (Plumber) does NOT see Carpenter request in queue.\n")

    # 4. Test get_worker_booking_requests for Sarathi (Carpenter & Painter)
    print("4. Testing get_worker_booking_requests for Sarathi (Carpenter & Painter)...")
    sarathi_requests = get_worker_booking_requests(current_user=sarathi, db=db)
    sarathi_b_ids = [r["id"] for r in sarathi_requests]
    print(f"   Sarathi requests count: {len(sarathi_requests)}")
    assert str(b_id) in sarathi_b_ids, "FAILED: Sarathi should have received Carpenter request!"
    print("   ✅ PASSED: Sarathi receives the Carpenter request.\n")

    # 5. Test accept_booking for Sarathi
    print("5. Testing accept_booking for Sarathi...")
    accept_res = accept_booking(booking_id=b_id, current_user=sarathi, db=db)
    assert accept_res["status"] == "success"
    assert accept_res["booking_status"] == "accepted"
    print("   ✅ PASSED: Sarathi accepted the booking successfully.\n")

    # 6. Test accept_booking conflict when Ravi attempts to accept the already-accepted booking
    print("6. Testing accept_booking: Ravi attempts to accept the already-accepted booking...")
    try:
        accept_booking(booking_id=b_id, current_user=ravi, db=db)
        assert False, "FAILED: Second worker acceptance should have raised an exception!"
    except HTTPException as e:
        assert e.status_code in (400, 403, 409)
        print(f"   ✅ PASSED: Concurrency protected! Raised status {e.status_code}: {e.detail}\n")

    # Clean up test booking
    b_obj = db.query(ServiceBooking).filter(ServiceBooking.id == b_id).first()
    if b_obj:
        db.delete(b_obj)
        db.commit()

    db.close()
    print("======================================================================")
    print("           ALL DIRECT ROUTER INTEGRATION TESTS PASSED!                ")
    print("======================================================================")

if __name__ == "__main__":
    test_direct_routers()
