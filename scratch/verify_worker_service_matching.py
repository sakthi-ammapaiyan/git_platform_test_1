import uuid
import sys
import os
sys.path.insert(0, os.path.abspath("."))
sys.path.insert(0, os.path.abspath("fastapi_backend"))
from datetime import datetime, timezone
from fastapi_backend.models import (
    ServiceBooking, WorkerLiveLocation, BookingStatus, User, UserRole,
    WorkerProfile, VerificationStatus, utc_now
)
from fastapi_backend.database import SessionLocal
from fastapi_backend.services.matching_service import (
    is_worker_eligible_for_booking, validate_worker_qualification,
    resolve_eligible_professions
)

print("=" * 60)
print("SAKTHI SEVA: WORKER-SERVICE MATCHING & PYLANCE VERIFICATION")
print("=" * 60)

# 1. Pylance / SQLAlchemy 2.0+ Model Typing & Attribute Assignment Verification
print("\n[Step 1] Verifying Model Instance Attributes & utc_now()...")
b = ServiceBooking()
new_id = uuid.uuid4()
new_worker_uuid = uuid.uuid4()
b.id = new_id
b.worker_id = new_worker_uuid
b.status = BookingStatus.accepted
now_ts = utc_now()
b.worker_notified_at = now_ts
b.service_category = "Plumbing"
b.address = "12 Main Street, Coimbatore"

assert b.id == new_id
assert b.worker_id == new_worker_uuid
assert b.status == BookingStatus.accepted
assert b.worker_notified_at == now_ts
assert b.worker_notified_at.tzinfo is not None, "Timestamp must be timezone-aware UTC"
print(" -> PASS: ServiceBooking instance attributes successfully updated without read-only descriptor errors.")

loc = WorkerLiveLocation()
loc_id = uuid.uuid4()
loc.id = loc_id
loc.worker_id = new_worker_uuid
loc.latitude = 11.0168
loc.longitude = 76.9558
loc.is_sharing = False
loc.updated_at = utc_now()

assert loc.is_sharing is False
assert loc.updated_at.tzinfo is not None
print(" -> PASS: WorkerLiveLocation instance attributes successfully updated without read-only descriptor errors.")

# 2. Database Worker Skill & Qualification Verification
print("\n[Step 2] Verifying Backend Worker-Service Qualification Engine...")
db = SessionLocal()

arun = db.query(User).filter(User.full_name == "Arun Kumar").first()
sarathi = db.query(User).filter(User.full_name == "Sarathi").first()

assert arun is not None, "Arun Kumar user must exist in database"
assert sarathi is not None, "Sarathi user must exist in database"
print(f" -> Arun Kumar ID: {arun.id}, Verified Skills: {arun.worker_profile.verified_skills}")
print(f" -> Sarathi ID: {sarathi.id}, Verified Skills: {sarathi.worker_profile.verified_skills}")

# Test Case A: Arun Kumar (Plumber) receives Carpenter request
carpenter_req = ServiceBooking(
    id=uuid.uuid4(),
    service_category="Carpenter work",
    status=BookingStatus.requested,
    customer_latitude=11.0168,
    customer_longitude=76.9558
)
is_arun_carpenter, arun_carpenter_msg = is_worker_eligible_for_booking(db, arun, carpenter_req)
print(f"\n[Test Case A] Arun Kumar (Plumber) on 'Carpenter work':")
print(f"    Eligible: {is_arun_carpenter}")
print(f"    Reason: {arun_carpenter_msg}")
assert is_arun_carpenter is False, "CRITICAL ERROR: Plumber MUST NOT be eligible for Carpenter work!"
print("    -> PASS: Arun Kumar correctly BLOCKED from Carpenter work.")

# Test Case B: Sarathi (Carpenter & Painter) receives Carpenter request
is_sarathi_carpenter, sarathi_carpenter_msg = is_worker_eligible_for_booking(db, sarathi, carpenter_req)
print(f"\n[Test Case B] Sarathi (Carpenter & Painter) on 'Carpenter work':")
print(f"    Eligible: {is_sarathi_carpenter}")
print(f"    Reason: {sarathi_carpenter_msg}")
assert is_sarathi_carpenter is True, "Sarathi MUST be eligible for Carpenter work!"
print("    -> PASS: Sarathi correctly APPROVED for Carpenter work.")

# Test Case C: Sarathi (Carpenter & Painter) receives Painter request
painter_req = ServiceBooking(
    id=uuid.uuid4(),
    service_category="Painting",
    status=BookingStatus.requested,
    customer_latitude=11.0168,
    customer_longitude=76.9558
)
is_sarathi_painter, sarathi_painter_msg = is_worker_eligible_for_booking(db, sarathi, painter_req)
print(f"\n[Test Case C] Sarathi (Carpenter & Painter) on 'Painting':")
print(f"    Eligible: {is_sarathi_painter}")
print(f"    Reason: {sarathi_painter_msg}")
assert is_sarathi_painter is True, "Sarathi MUST be eligible for Painting work!"
print("    -> PASS: Sarathi correctly APPROVED for Painting work.")

# Test Case D: Arun Kumar (Plumber) receives Plumbing request
plumber_req = ServiceBooking(
    id=uuid.uuid4(),
    service_category="Plumbing",
    status=BookingStatus.requested,
    customer_latitude=11.0168,
    customer_longitude=76.9558
)
is_arun_plumber, arun_plumber_msg = is_worker_eligible_for_booking(db, arun, plumber_req)
print(f"\n[Test Case D] Arun Kumar (Plumber) on 'Plumbing':")
print(f"    Eligible: {is_arun_plumber}")
print(f"    Reason: {arun_plumber_msg}")
assert is_arun_plumber is True, "Arun Kumar MUST be eligible for Plumbing work!"
print("    -> PASS: Arun Kumar correctly APPROVED for Plumbing work.")

# Test Case E: Sarathi receives Plumbing request
is_sarathi_plumber, sarathi_plumber_msg = is_worker_eligible_for_booking(db, sarathi, plumber_req)
print(f"\n[Test Case E] Sarathi on 'Plumbing':")
print(f"    Eligible: {is_sarathi_plumber}")
print(f"    Reason: {sarathi_plumber_msg}")
assert is_sarathi_plumber is False, "Sarathi MUST NOT be eligible for Plumbing work!"
print("    -> PASS: Sarathi correctly BLOCKED from Plumbing work.")

print("\n" + "=" * 60)
print("ALL VERIFICATIONS COMPLETED SUCCESSFULLY!")
print("=" * 60)
