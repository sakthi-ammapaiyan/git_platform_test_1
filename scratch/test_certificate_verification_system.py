"""
End-to-End Verification Test Suite for Worker Certificate Verification System
Sakthi Seva – Cooperative Gig Services Platform
Tests:
1. Worker certificate upload (PDF/Image format) with metadata (name, ID, issuing org, skill).
2. Document persistence in storage with status="pending".
3. Security boundary: Customer cannot see pending or rejected certificates.
4. Admin authorization & review: Admin approves/verifies certificate.
5. Automatic profile sync: Worker skill activated, worker profile is_verified set, verified badge granted.
6. Customer inspection: Public read-only view returns verified certificate with required fields.
7. Admin rejection: Admin rejects invalid certificate with mandatory reason; worker skill rejected.
8. Customer immutability: Customer cannot alter certificates or approval statuses.
"""
import os
import sys
import uuid
from datetime import datetime, timezone

# Ensure DISABLE_SQLALCHEMY_CEXT is set for Windows environment
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"
os.environ["ENVIRONMENT"] = "development"

# Setup sys.path
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FASTAPI_DIR = os.path.join(BASE_DIR, "fastapi_backend")
if FASTAPI_DIR not in sys.path:
    sys.path.insert(0, FASTAPI_DIR)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from database import SessionLocal, engine, Base
import models
from models import (
    User, WorkerProfile, CustomerProfile, WorkerSkill, Skill,
    WorkerCertificate, UserRole, VerificationStatus, utc_now
)
from security import create_access_token
from main import app

client = TestClient(app)

def run_tests():
    print("=" * 70)
    print("SAKTHI SEVA – WORKER CERTIFICATE VERIFICATION SYSTEM TEST SUITE")
    print("=" * 70)

    db: Session = SessionLocal()

    # 1. Setup Test Users
    # 1a. Test Worker: Kavita Sharma
    test_worker_phone = f"+9199999{uuid.uuid4().hex[:5]}"
    worker_user = db.query(User).filter(User.phone_number == test_worker_phone).first()
    if not worker_user:
        worker_user = User(
            id=uuid.uuid4(),
            phone_number=test_worker_phone,
            full_name="Kavita Sharma",
            email="kavita.worker@sakthiseva.org",
            role=UserRole.worker,
            is_active=True,
            is_verified=False
        )
        db.add(worker_user)
        db.commit()
        db.refresh(worker_user)

    # Worker Profile
    worker_profile = db.query(WorkerProfile).filter(WorkerProfile.user_id == worker_user.id).first()
    if not worker_profile:
        worker_profile = WorkerProfile(
            id=uuid.uuid4(),
            user_id=worker_user.id,
            profession="Electrician",
            service_categories=["Electrician", "Plumber"],
            skills_description="Experienced residential electrician and plumber.",
            service_area="Coimbatore City",
            verification_status=VerificationStatus.pending,
            verified_skills=[]
        )
        db.add(worker_profile)
        db.commit()
        db.refresh(worker_profile)

    # 1b. Test Admin
    test_admin_phone = f"+9188888{uuid.uuid4().hex[:5]}"
    admin_user = User(
        id=uuid.uuid4(),
        phone_number=test_admin_phone,
        full_name="Sakthi Admin",
        email="admin@sakthiseva.org",
        role=UserRole.admin,
        is_active=True,
        is_verified=True
    )
    db.add(admin_user)

    # 1c. Test Customer
    test_customer_phone = f"+9177777{uuid.uuid4().hex[:5]}"
    customer_user = User(
        id=uuid.uuid4(),
        phone_number=test_customer_phone,
        full_name="Ananya Raman",
        email="ananya.customer@example.com",
        role=UserRole.customer,
        is_active=True,
        is_verified=True
    )
    db.add(customer_user)
    db.commit()

    worker_token = create_access_token(user_id=str(worker_user.id), role=str(worker_user.role.value), token_version=worker_user.token_version)
    admin_token = create_access_token(user_id=str(admin_user.id), role=str(admin_user.role.value), token_version=admin_user.token_version)
    customer_token = create_access_token(user_id=str(customer_user.id), role=str(customer_user.role.value), token_version=customer_user.token_version)

    worker_headers = {"Authorization": f"Bearer {worker_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    customer_headers = {"Authorization": f"Bearer {customer_token}"}

    print("[Setup] Test entities created successfully.")
    print(f"  Worker ID: {worker_user.id} ({worker_user.full_name})")
    print(f"  Admin ID:  {admin_user.id} ({admin_user.full_name})")
    print(f"  Customer ID: {customer_user.id} ({customer_user.full_name})\n")

    # ── TEST 1: Worker uploads skill certificate ──────────────────────────
    print("[TEST 1] Worker uploads skill certificate (PDF/Image metadata)...")
    cert_payload = {
        "certificate_name": "ITI Electrical Wireman Grade 1",
        "certificate_id": f"TN-ITI-2024-{uuid.uuid4().hex[:4].upper()}",
        "issuing_organization": "State Board of Technical Education, Tamil Nadu",
        "skill_name": "Electrician",
        "issue_date": "2024-01-15",
        "expiry_date": "2029-01-15",
        "filename": "kavita_electrical_cert.pdf",
        "file_base64": "JVBERi0xLjQKJcTl8uXrCg==...",  # sample base64 PDF header
        "content_type": "application/pdf"
    }

    res = client.post("/api/certificates/upload", json=cert_payload, headers=worker_headers)
    assert res.status_code == 201, f"Expected 201, got {res.status_code}: {res.text}"
    cert_data = res.json()["certificate"]
    cert_id = cert_data["id"]
    print(f"  -> Uploaded successfully! Certificate ID: {cert_data['certificate_id']}")
    print(f"  -> Initial Status: {cert_data['status']} (Expected: pending)")
    assert cert_data["status"] == "pending"
    assert cert_data["skill_name"] == "Electrician"
    print("  [PASS] Test 1: Certificate upload and pending registration OK.\n")

    # ── TEST 2: Customer privacy boundary (Pending not visible to customer) ─
    print("[TEST 2] Testing customer privacy & security boundary on pending certificate...")
    cust_res = client.get(f"/api/certificates/worker/{worker_user.id}", headers=customer_headers)
    assert cust_res.status_code == 200
    cust_data = cust_res.json()
    print(f"  -> Customer view verified count: {cust_data['verified_certificates_count']}")
    print(f"  -> Customer view badge status: {cust_data['has_verified_badge']}")
    assert cust_data["verified_certificates_count"] == 0, "Pending cert must NOT appear in customer verified view"
    assert cust_data["has_verified_badge"] is False, "Badge must NOT be active while pending"

    # Direct access to pending cert detail by customer should be denied (403)
    detail_res = client.get(f"/api/certificates/{cert_id}", headers=customer_headers)
    assert detail_res.status_code == 403, f"Expected 403 Forbidden for pending cert, got {detail_res.status_code}"
    print("  -> Direct customer access to pending cert detail correctly blocked (403 Forbidden).")
    print("  [PASS] Test 2: Customer access boundary strictly enforced.\n")

    # ── TEST 3: Admin reviews certificate in verification queue ───────────
    print("[TEST 3] Admin reviews pending certificates in queue...")
    admin_list_res = client.get("/api/certificates/admin/all?status=pending", headers=admin_headers)
    assert admin_list_res.status_code == 200
    admin_list = admin_list_res.json()["certificates"]
    matching_cert = next((c for c in admin_list if c["id"] == cert_id), None)
    assert matching_cert is not None, "Uploaded cert must appear in admin review queue"
    print(f"  -> Found certificate in admin queue: {matching_cert['certificate_name']} by {matching_cert['worker_name']}")
    print("  [PASS] Test 3: Admin review queue listing OK.\n")

    # ── TEST 4: Admin verifies / approves certificate ─────────────────────
    print("[TEST 4] Admin approves & verifies skill certificate...")
    verify_payload = {"admin_notes": "Official state vocational registry record verified by Administrator."}
    verify_res = client.put(f"/api/certificates/admin/{cert_id}/verify", json=verify_payload, headers=admin_headers)
    assert verify_res.status_code == 200, f"Expected 200, got {verify_res.status_code}: {verify_res.text}"
    verified_cert = verify_res.json()["certificate"]
    print(f"  -> New Status: {verified_cert['status']} (Expected: verified)")
    print(f"  -> Verification Date: {verified_cert['verification_date']}")
    print(f"  -> Verified by ID: {verified_cert['verified_by_id']}")
    assert verified_cert["status"] == "verified"
    assert verified_cert["verification_date"] is not None
    assert str(verified_cert["verified_by_id"]) == str(admin_user.id)

    # Verify WorkerSkill and WorkerProfile synchronization in database
    db.expire_all()
    updated_ws = db.query(WorkerSkill).filter(
        WorkerSkill.worker_id == worker_user.id,
        WorkerSkill.skill_name == "Electrician"
    ).first()
    assert updated_ws is not None, "WorkerSkill record must exist"
    assert updated_ws.is_verified is True, "WorkerSkill must be marked is_verified=True"
    assert updated_ws.verification_status == "approved", "WorkerSkill status must be 'approved'"
    print(f"  -> WorkerSkill record updated: is_verified={updated_ws.is_verified}, status={updated_ws.verification_status}")

    updated_profile = db.query(WorkerProfile).filter(WorkerProfile.user_id == worker_user.id).first()
    assert updated_profile.verification_status == VerificationStatus.approved, "WorkerProfile must be marked approved"
    assert "Electrician" in (updated_profile.verified_skills or []), "Electrician must be in verified_skills list"
    db.refresh(worker_user)
    assert worker_user.is_verified is True, "worker_user.is_verified must be True"
    print(f"  -> WorkerProfile verified badge active: status={updated_profile.verification_status}, verified_skills={updated_profile.verified_skills}")
    print("  [PASS] Test 4: Admin verification and database synchronization OK.\n")

    # ── TEST 5: Customer accesses verified worker profile ─────────────────
    print("[TEST 5] Customer inspects worker verified profile & certificates...")
    cust_res2 = client.get(f"/api/certificates/worker/{worker_user.id}", headers=customer_headers)
    assert cust_res2.status_code == 200
    cust_view = cust_res2.json()
    print(f"  -> Worker Name: {cust_view['worker_name']}")
    print(f"  -> Has Verified Badge: {cust_view['has_verified_badge']}")
    print(f"  -> Verified Certificates Count: {cust_view['verified_certificates_count']}")
    assert cust_view["has_verified_badge"] is True, "Verified badge must be true for customer"
    assert cust_view["verified_certificates_count"] >= 1, "Must contain at least 1 verified certificate"

    cert_item = cust_view["certificates"][0]
    print(f"  -> Certificate Name: {cert_item['certificate_name']}")
    print(f"  -> Certificate ID:   {cert_item['certificate_id']}")
    print(f"  -> Issuing Org:      {cert_item['issuing_organization']}")
    print(f"  -> Trade Skill:      {cert_item['skill_name']}")
    print(f"  -> Status:           {cert_item['status']}")
    assert cert_item["status"] == "verified"
    assert "rejection_reason" not in cert_item or cert_item.get("rejection_reason") is None
    print("  [PASS] Test 5: Customer view correctly displays approved certificate and Verified Badge.\n")

    # ── TEST 6: Admin Rejection Workflow ──────────────────────────────────
    print("[TEST 6] Testing Admin rejection for an invalid certificate...")
    # Worker uploads a second certificate (e.g. unreadable scan)
    cert2_payload = {
        "certificate_name": "Plumbing Trade Competency",
        "certificate_id": f"PLUMB-UNVERIFIED-{uuid.uuid4().hex[:4]}",
        "issuing_organization": "Private Workshop Training",
        "skill_name": "Plumber",
        "filename": "blurry_scan.jpg",
        "file_base64": "/9j/4AAQSkZJRg==",
        "content_type": "image/jpeg"
    }
    res2 = client.post("/api/certificates/upload", json=cert2_payload, headers=worker_headers)
    cert2_id = res2.json()["certificate"]["id"]

    # Admin rejects certificate
    reject_payload = {
        "rejection_reason": "Certificate image is blurry and issuing seal is illegible. Please re-upload high resolution document."
    }
    reject_res = client.put(f"/api/certificates/admin/{cert2_id}/reject", json=reject_payload, headers=admin_headers)
    assert reject_res.status_code == 200
    rejected_data = reject_res.json()["certificate"]
    print(f"  -> Status: {rejected_data['status']} (Expected: rejected)")
    print(f"  -> Rejection Reason: {rejected_data['rejection_reason']}")
    assert rejected_data["status"] == "rejected"
    assert "blurry" in rejected_data["rejection_reason"]

    # Ensure rejected certificate is NOT included in customer public view
    cust_res3 = client.get(f"/api/certificates/worker/{worker_user.id}", headers=customer_headers)
    cust_certs = cust_res3.json()["certificates"]
    assert not any(c["id"] == cert2_id for c in cust_certs), "Rejected certificate must NOT appear in customer view"
    print("  -> Rejected certificate successfully excluded from customer profile.")
    print("  [PASS] Test 6: Rejection workflow and privacy isolation OK.\n")

    # ── TEST 7: Customer modification attempt blocked (Read-only guarantee)
    print("[TEST 7] Testing security enforcement: Customer attempting to alter certificate...")
    cust_verify_attempt = client.put(
        f"/api/certificates/admin/{cert2_id}/verify",
        json={"admin_notes": "Attempt by unauthorized customer"},
        headers=customer_headers
    )
    assert cust_verify_attempt.status_code in [401, 403], f"Expected 401/403, got {cust_verify_attempt.status_code}"
    print(f"  -> Customer unauthorized verify attempt correctly blocked with HTTP {cust_verify_attempt.status_code}.")
    print("  [PASS] Test 7: Customer mutation blocked, read-only security verified.\n")

    # Clean up test records
    print("[Cleanup] Cleaning up test records from database...")
    db.query(WorkerCertificate).filter(WorkerCertificate.worker_id == worker_user.id).delete()
    db.query(WorkerSkill).filter(WorkerSkill.worker_id == worker_user.id).delete()
    db.query(WorkerProfile).filter(WorkerProfile.user_id == worker_user.id).delete()
    db.query(User).filter(User.id.in_([worker_user.id, admin_user.id, customer_user.id])).delete()
    db.commit()
    db.close()

    print("=" * 70)
    print("ALL 7 END-TO-END VERIFICATION TESTS PASSED SUCCESSFULLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_tests()
