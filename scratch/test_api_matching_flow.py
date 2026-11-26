"""
Sakthi Seva – API End-to-End Worker Matching & Booking Test
Tests HTTP endpoints via FastAPI TestClient:
1. Customer logs in and books Carpenter work.
2. Arun Kumar logs in (Plumber) -> /api/worker/booking-requests -> Carpenter request NOT present.
3. Sarathi logs in (Carpenter + Painter) -> /api/worker/booking-requests -> Carpenter request IS present.
4. Customer tries to specifically assign Arun Kumar for Carpenter work -> 400 Bad Request.
5. Customer specifically assigns Sarathi for Carpenter work -> 201 Created.
6. Sarathi accepts booking -> 200 OK.
7. Another worker tries to accept same booking -> 409 Conflict.
"""
import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "fastapi_backend"))

from fastapi.testclient import TestClient
from main import app
from database import SessionLocal
from models import User

client = TestClient(app)

def run_api_tests():
    print("======================================================================")
    print("         SAKTHI SEVA – API END-TO-END MATCHING TEST FLOW              ")
    print("======================================================================\n")

    # Helper function to get token
    def login(phone, password="password123"):
        res = client.post("/api/auth/login", json={"identifier": phone, "password": password})
        assert res.status_code == 200, f"Login failed for {phone}: {res.text}"
        return res.json()["access_token"]

    cust_token = login("9876543210")
    arun_token = login("9876543222")   # Arun Kumar - Plumber
    sarathi_token = login("9876543215") # Sarathi - Carpenter + Painter
    ravi_token = login("9876543221")   # Ravi Sharma - Electrician

    headers_cust = {"Authorization": f"Bearer {cust_token}"}
    headers_arun = {"Authorization": f"Bearer {arun_token}"}
    headers_sarathi = {"Authorization": f"Bearer {sarathi_token}"}
    headers_ravi = {"Authorization": f"Bearer {ravi_token}"}

    db = SessionLocal()
    arun_user = db.query(User).filter(User.phone_number == "9876543222").first()
    sarathi_user = db.query(User).filter(User.phone_number == "9876543215").first()
    db.close()

    # 1. Customer creates an open (unassigned) Carpenter request
    print("1. Customer creates an open Carpenter request...")
    res_b1 = client.post(
        "/api/bookings",
        json={
            "service_category": "Carpenter work",
            "address": "Gandhipuram Cross Cut Road, Coimbatore",
            "description": "Repair wooden dining table",
            "total_amount": 450.0
        },
        headers=headers_cust
    )
    assert res_b1.status_code == 201, f"Create booking failed: {res_b1.text}"
    booking_id = res_b1.json()["id"]
    print(f"   Created booking: ID={booking_id}, Service=Carpenter work\n")

    # 2. Arun Kumar (Plumber) checks his booking requests
    print("2. Arun Kumar (Plumber) checks /api/worker/booking-requests...")
    res_arun_reqs = client.get("/api/worker/booking-requests", headers=headers_arun)
    assert res_arun_reqs.status_code == 200
    arun_req_ids = [r["id"] for r in res_arun_reqs.json()]
    print(f"   Arun received {len(arun_req_ids)} requests. Contains Carpenter booking? -> {booking_id in arun_req_ids}")
    assert booking_id not in arun_req_ids, "CRITICAL ERROR: Arun Kumar received Carpenter request!"
    print("   ✅ PASSED: Arun Kumar does NOT receive Carpenter request.\n")

    # 3. Sarathi (Carpenter) checks his booking requests
    print("3. Sarathi (Carpenter) checks /api/worker/booking-requests...")
    res_sarathi_reqs = client.get("/api/worker/booking-requests", headers=headers_sarathi)
    assert res_sarathi_reqs.status_code == 200
    sarathi_req_ids = [r["id"] for r in res_sarathi_reqs.json()]
    print(f"   Sarathi received {len(sarathi_req_ids)} requests. Contains Carpenter booking? -> {booking_id in sarathi_req_ids}")
    assert booking_id in sarathi_req_ids, "ERROR: Sarathi should have received Carpenter request!"
    print("   ✅ PASSED: Sarathi DOES receive Carpenter request.\n")

    # 4. Customer attempts to specifically select Arun Kumar for Carpenter work
    print("4. Customer specifically selects Arun Kumar (Plumber) for Carpenter work...")
    res_bad_assign = client.post(
        "/api/bookings",
        json={
            "service_category": "Carpenter work",
            "worker_id": str(arun_user.id),
            "address": "Gandhipuram, Coimbatore",
            "description": "Custom wooden door"
        },
        headers=headers_cust
    )
    print(f"   Response status: {res_bad_assign.status_code}")
    print(f"   Response detail: {res_bad_assign.json().get('detail')}")
    assert res_bad_assign.status_code == 400, "ERROR: Assignment of unqualified worker was not rejected!"
    print("   ✅ PASSED: Mismatched worker assignment was rejected with 400 Bad Request.\n")

    # 5. Customer specifically selects Sarathi for Carpenter work
    print("5. Customer specifically selects Sarathi (Carpenter) for Carpenter work...")
    res_good_assign = client.post(
        "/api/bookings",
        json={
            "service_category": "Carpenter work",
            "worker_id": str(sarathi_user.id),
            "address": "Gandhipuram, Coimbatore",
            "description": "Custom wooden door"
        },
        headers=headers_cust
    )
    assert res_good_assign.status_code == 201, f"Failed: {res_good_assign.text}"
    sarathi_assigned_bid = res_good_assign.json()["id"]
    print(f"   Assigned booking created: ID={sarathi_assigned_bid}\n")

    # 6. Sarathi accepts the open booking (from step 1)
    print("6. Sarathi accepts the open Carpenter booking...")
    res_accept1 = client.put(f"/api/bookings/{booking_id}/accept", headers=headers_sarathi)
    assert res_accept1.status_code == 200, f"Acceptance failed: {res_accept1.text}"
    print(f"   Sarathi accepted successfully: status={res_accept1.json().get('booking_status')}\n")

    # 7. Another worker tries to accept the same booking
    print("7. Another worker attempts to accept the already accepted booking...")
    res_accept_conflict = client.put(f"/api/bookings/{booking_id}/accept", headers=headers_ravi)
    print(f"   Response status: {res_accept_conflict.status_code}")
    print(f"   Response detail: {res_accept_conflict.json().get('detail')}")
    assert res_accept_conflict.status_code in (400, 403, 409), "Concurrency check failed!"
    print("   ✅ PASSED: Duplicate acceptance prevented!\n")

    print("======================================================================")
    print("             ALL API WORKER MATCHING TESTS PASSED!                    ")
    print("======================================================================")

if __name__ == "__main__":
    run_api_tests()
