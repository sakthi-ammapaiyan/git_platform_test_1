import sys
import os
import uuid
from fastapi import HTTPException

# Ensure root directory is on PYTHONPATH
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal
from models import User, UserRole, CustomerProfile, WorkerProfile
from schemas import (
    CustomerRegisterRequest, WorkerRegisterRequest, LoginRequest,
    ResetPasswordRequest, CheckPhoneRequest, CheckEmailRequest
)
from routers.auth import (
    register_customer, register_worker, login,
    reset_password, check_phone_number, check_email_address
)

def run_tests():
    db = SessionLocal()
    print("==================================================")
    print("   SAKTHI SEVA - NO OTP AUTH VERIFICATION TEST   ")
    print("==================================================")

    # Generate unique test phone numbers & emails
    unique_suffix = str(uuid.uuid4().int)[:6]
    test_customer_phone = f"9100{unique_suffix}"
    test_worker_phone = f"9200{unique_suffix}"
    test_customer_email = f"cust_{unique_suffix}@sakthiseva.org"
    test_worker_email = f"work_{unique_suffix}@sakthiseva.org"

    try:
        # ── TEST 1: Customer Registration without OTP ─────────
        print("\n1. Testing Customer Registration without OTP...")
        cust_req = CustomerRegisterRequest(
            full_name=f"Test Customer {unique_suffix}",
            phone_number=test_customer_phone,
            email=test_customer_email,
            password="Password@123",
            confirm_password="Password@123",
            city="Coimbatore",
            address="123 Anna Nagar, Coimbatore"
        )
        cust_res = register_customer(cust_req, db=db)
        assert cust_res.access_token is not None
        assert cust_res.user.role == UserRole.customer
        assert cust_res.user.is_verified is True
        print(f"✓ Customer registered successfully without OTP! Token issued, user verified: {cust_res.user.full_name}")

        # ── TEST 2: Worker Registration without OTP ───────────
        print("\n2. Testing Worker Registration without OTP...")
        worker_req = WorkerRegisterRequest(
            full_name=f"Test Worker {unique_suffix}",
            phone_number=test_worker_phone,
            email=test_worker_email,
            password="Password@123",
            confirm_password="Password@123",
            service_categories=["Electrician", "Plumber"],
            skills_description="Certified Domestic Electrician and Plumber",
            service_area="Coimbatore South",
            experience_years=5
        )
        worker_res = register_worker(worker_req, db=db)
        assert worker_res.access_token is not None
        assert worker_res.user.role == UserRole.worker
        assert worker_res.user.is_verified is True
        print(f"✓ Worker registered successfully without OTP! Token issued, user verified: {worker_res.user.full_name}")

        # ── TEST 3: Duplicate Mobile Registration Blocked ─────
        print("\n3. Testing Duplicate Mobile Number Registration Blocked (409 Conflict)...")
        dup_phone_req = CustomerRegisterRequest(
            full_name="Imposter User",
            phone_number=test_customer_phone,  # duplicate
            email=f"diff_{unique_suffix}@example.com",
            password="Password@123",
            confirm_password="Password@123"
        )
        try:
            register_customer(dup_phone_req, db=db)
            assert False, "Duplicate phone registration should have raised HTTPException 409"
        except HTTPException as e:
            assert e.status_code == 409
            print(f"✓ Duplicate mobile prevented correctly (HTTP 409): {e.detail}")

        # ── TEST 4: Duplicate Email Registration Blocked ──────
        print("\n4. Testing Duplicate Email Registration Blocked (409 Conflict)...")
        dup_email_req = CustomerRegisterRequest(
            full_name="Another Imposter",
            phone_number=f"9300{unique_suffix}",
            email=test_customer_email,  # duplicate
            password="Password@123",
            confirm_password="Password@123"
        )
        try:
            register_customer(dup_email_req, db=db)
            assert False, "Duplicate email registration should have raised HTTPException 409"
        except HTTPException as e:
            assert e.status_code == 409
            print(f"✓ Duplicate email prevented correctly (HTTP 409): {e.detail}")

        # ── TEST 5: Customer Login with Valid Password ────────
        print("\n5. Testing Customer Password Login...")
        cust_login_req = LoginRequest(
            phone_number=test_customer_phone,
            password="Password@123",
            requested_role=UserRole.customer
        )
        login_res = login(cust_login_req, db=db)
        assert login_res.access_token is not None
        assert login_res.user.role == UserRole.customer
        print("✓ Customer logged in successfully with password.")

        # ── TEST 6: Worker Login with Valid Password ──────────
        print("\n6. Testing Worker Password Login...")
        worker_login_req = LoginRequest(
            phone_number=test_worker_phone,
            password="Password@123",
            requested_role=UserRole.worker
        )
        worker_res_login = login(worker_login_req, db=db)
        assert worker_res_login.access_token is not None
        assert worker_res_login.user.role == UserRole.worker
        print("✓ Worker logged in successfully with password.")

        # ── TEST 7: Role Mismatch Protection ──────────────────
        print("\n7. Testing Role Mismatch Protection (Customer logging in via Worker tab)...")
        mismatch_req = LoginRequest(
            phone_number=test_customer_phone,
            password="Password@123",
            requested_role=UserRole.worker  # Customer trying to log in as Worker
        )
        try:
            login(mismatch_req, db=db)
            assert False, "Role mismatch should have raised HTTPException 403"
        except HTTPException as e:
            assert e.status_code == 403
            print(f"✓ Role mismatch blocked properly (HTTP 403): {e.detail}")

        # ── TEST 8: Incorrect Password Rejection ──────────────
        print("\n8. Testing Incorrect Password Rejection (401)...")
        bad_pw_req = LoginRequest(
            phone_number=test_customer_phone,
            password="WrongPassword999",
            requested_role=UserRole.customer
        )
        try:
            login(bad_pw_req, db=db)
            assert False, "Wrong password should have raised HTTPException 401"
        except HTTPException as e:
            assert e.status_code == 401
            print(f"✓ Incorrect password rejected properly (HTTP 401): {e.detail}")

        # ── TEST 9: Password Reset directly without OTP ───────
        print("\n9. Testing Reset Password directly without OTP...")
        reset_req = ResetPasswordRequest(
            phone_number=test_customer_phone,
            new_password="NewSecretPassword@456",
            confirm_password="NewSecretPassword@456"
        )
        reset_res = reset_password(reset_req, db=db)
        assert reset_res.status == "success"
        print("✓ Password reset without OTP successful!")

        # Verify login with newly reset password
        new_login_req = LoginRequest(
            phone_number=test_customer_phone,
            password="NewSecretPassword@456",
            requested_role=UserRole.customer
        )
        new_login_res = login(new_login_req, db=db)
        assert new_login_res.access_token is not None
        print("✓ Successfully logged in with newly reset password.")

        # ── TEST 10: Seed Users Verification ──────────────────
        print("\n10. Testing Existing Demo Accounts (Customer, Worker, Admin)...")
        demo_accounts = [
            {"phone": "9876543210", "pw": "123456", "role": UserRole.customer},
            {"phone": "9876543211", "pw": "123456", "role": UserRole.worker},
            {"phone": "9999999999", "pw": "admin123", "role": UserRole.admin}
        ]
        for acc in demo_accounts:
            res = login(LoginRequest(phone_number=acc["phone"], password=acc["pw"], requested_role=acc["role"]), db=db)
            assert res.access_token is not None
            print(f"  ✓ Login {acc['role'].value} ({acc['phone']}): Verified with token.")

        print("\n==================================================")
        print("    ALL AUTHENTICATION TESTS PASSED PERFECTLY!    ")
        print("==================================================")

    finally:
        db.close()

if __name__ == "__main__":
    run_tests()
