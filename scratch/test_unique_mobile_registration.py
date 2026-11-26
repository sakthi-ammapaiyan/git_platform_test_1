"""
Test Suite: Unique Mobile Number Registration & One Account Policy (Sakthi Seva)
Tests all requirements:
1. One mobile number can only be registered once across the entire application.
2. Duplicate checks against database.
3. If registered as Customer or Worker, block new registration.
4. Exact error message: 'This mobile number is already registered. Please log in using your existing account.'
5. Login navigation & forgot password availability.
6. UNIQUE constraint on mobile number.
7. Safe IntegrityError handling.
8. Phone number normalization (+91, spaces, hyphens, leading 0).
9. Cross-role prevention.
10. Password-based authentication without OTP.
"""
import sys
import os
import random
from fastapi import HTTPException

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "fastapi_backend"))

from database import SessionLocal, engine
from models import User, UserRole, CustomerProfile, WorkerProfile
from security import normalize_phone_number, hash_password, verify_password
from schemas import (
    CheckPhoneRequest, CustomerRegisterRequest, WorkerRegisterRequest,
    LoginRequest, ResetPasswordRequest
)
from routers.auth import (
    check_phone_number, register_customer, register_worker,
    login, reset_password
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy import text

EXACT_MSG = "This mobile number is already registered. Please log in using your existing account."

def run_tests():
    print("=" * 70)
    print("STARTING TEST SUITE: UNIQUE MOBILE NUMBER REGISTRATION (ONE ACCOUNT)")
    print("=" * 70)
    passed = 0
    total = 0
    db = SessionLocal()

    try:
        # ── Test 1: Phone Normalization Logic ──────────────────────────────
        total += 1
        print("\n[Test 1] Testing Phone Normalization Logic...")
        test_cases = [
            ("9812345678", "9812345678"),
            ("+91 98123 45678", "9812345678"),
            ("+91-98123-45678", "9812345678"),
            ("09812345678", "9812345678"),
            ("+9109812345678", "9812345678"),
            ("919812345678", "9812345678"),
        ]
        all_normalized = True
        for raw, expected in test_cases:
            norm = normalize_phone_number(raw)
            if norm != expected:
                print(f"  FAILED: '{raw}' -> '{norm}', expected '{expected}'")
                all_normalized = False
            else:
                print(f"  OK: '{raw}' -> '{norm}'")
        
        if all_normalized:
            passed += 1
            print("  --> PASS: Phone Normalization works accurately for all variants.")
        else:
            print("  --> FAIL: Phone Normalization failed.")

        # ── Test 2: Database Unique Constraint Check ────────────────────────
        total += 1
        print("\n[Test 2] Verifying UNIQUE constraint on users.phone_number...")
        with engine.connect() as conn:
            indices = conn.execute(text("PRAGMA index_list('users');")).fetchall()
            unique_indices = [idx for idx in indices if idx[2] == 1]
            print(f"  Found {len(unique_indices)} unique indices on users table.")
            phone_uq_found = False
            for uq in unique_indices:
                cols = conn.execute(text(f"PRAGMA index_info('{uq[1]}');")).fetchall()
                col_names = [c[2] for c in cols]
                if "phone_number" in col_names:
                    phone_uq_found = True
                    print(f"  Found unique index '{uq[1]}' on column: {col_names}")
                    break
            
            if phone_uq_found:
                passed += 1
                print("  --> PASS: Database level UNIQUE constraint verified on phone_number.")
            else:
                print("  --> FAIL: No unique index found on phone_number.")

        # Generate fresh test phone numbers
        rand_suffix = str(random.randint(100000, 999999))
        fresh_phone = f"9876{rand_suffix}"
        print(f"\nUsing fresh test phone number: {fresh_phone}")

        # ── Test 3: Check-Phone Endpoint on Unregistered Number ────────────
        total += 1
        print("\n[Test 3] Calling check_phone_number for unregistered number...")
        res_chk = check_phone_number(CheckPhoneRequest(phone_number=fresh_phone), db)
        if res_chk.exists is False:
            passed += 1
            print(f"  --> PASS: Correctly reported phone not registered: {res_chk}")
        else:
            print(f"  --> FAIL: Phone unexpectedly reported as registered: {res_chk}")

        # ── Test 4: Register New Customer (Password Auth, No OTP) ─────────
        total += 1
        print("\n[Test 4] Registering new Customer with phone...")
        req_cust = CustomerRegisterRequest(
            full_name="Ramesh Test Customer",
            phone_number=fresh_phone,
            password="SecurePassword123!",
            confirm_password="SecurePassword123!",
            address="Gandhipuram",
            city="Coimbatore"
        )
        res_reg = register_customer(req_cust, db)
        if res_reg.access_token and res_reg.user:
            passed += 1
            print(f"  --> PASS: Customer registered successfully without OTP. Access token generated.")
        else:
            print(f"  --> FAIL: Registration failed: {res_reg}")

        # ── Test 5: Duplicate Registration Attempt as Customer ─────────────
        total += 1
        print("\n[Test 5] Attempting duplicate registration as Customer with SAME phone...")
        caught_409 = False
        try:
            register_customer(req_cust, db)
        except HTTPException as e:
            if e.status_code == 409 and e.detail == EXACT_MSG:
                caught_409 = True
                print(f"  Caught HTTPException 409 with detail: '{e.detail}'")
        
        if caught_409:
            passed += 1
            print(f"  --> PASS: Blocked duplicate Customer registration with exact message:\n      \"{EXACT_MSG}\"")
        else:
            print("  --> FAIL: Duplicate registration was not blocked with 409.")

        # ── Test 6: Cross-Role Registration Attempt as Worker ──────────────
        total += 1
        print("\n[Test 6] Attempting CROSS-ROLE registration as Worker with same phone...")
        req_worker_cross = WorkerRegisterRequest(
            full_name="Ramesh Imposter Worker",
            phone_number=fresh_phone,
            password="WorkerPassword123!",
            confirm_password="WorkerPassword123!",
            service_categories=["Electrician"],
            skills_description="Expert Electrician with 3 years experience",
            experience_years=3,
            service_area="Coimbatore"
        )
        caught_cross_409 = False
        try:
            register_worker(req_worker_cross, db)
        except HTTPException as e:
            if e.status_code == 409 and e.detail == EXACT_MSG:
                caught_cross_409 = True
                print(f"  Caught HTTPException 409 with detail: '{e.detail}'")
        
        if caught_cross_409:
            passed += 1
            print(f"  --> PASS: Cross-role Worker registration blocked with exact message:\n      \"{EXACT_MSG}\"")
        else:
            print("  --> FAIL: Cross-role registration was not blocked.")

        # ── Test 7: Duplicate Check with Formatted Variants (+91, spaces) ──
        total += 1
        print("\n[Test 7] Attempting duplicate registration with formatted variant '+91 98...'...")
        formatted_phone = f"+91 {fresh_phone[:5]} {fresh_phone[5:]}"
        req_formatted = CustomerRegisterRequest(
            full_name="Ramesh Formatted Variant",
            phone_number=formatted_phone,
            password="SecurePassword123!",
            confirm_password="SecurePassword123!",
            address="Gandhipuram",
            city="Coimbatore"
        )
        caught_formatted_409 = False
        try:
            register_customer(req_formatted, db)
        except HTTPException as e:
            if e.status_code == 409 and e.detail == EXACT_MSG:
                caught_formatted_409 = True
                print(f"  Caught HTTPException 409 with detail: '{e.detail}'")
        
        if caught_formatted_409:
            passed += 1
            print("  --> PASS: Formatted duplicate variant blocked with exact message.")
        else:
            print("  --> FAIL: Formatted duplicate variant not blocked.")

        # ── Test 8: Check-Phone Endpoint for Registered Number ─────────────
        total += 1
        print("\n[Test 8] Calling check_phone_number for registered number...")
        res_chk_reg = check_phone_number(CheckPhoneRequest(phone_number=formatted_phone), db)
        if res_chk_reg.exists is True and res_chk_reg.message == EXACT_MSG:
            passed += 1
            print(f"  --> PASS: check_phone_number returned exists=True with exact message:\n      \"{res_chk_reg.message}\"")
        else:
            print(f"  --> FAIL: Unexpected check_phone response: {res_chk_reg}")

        # ── Test 9: Register Worker with Separate Fresh Number ─────────────
        total += 1
        rand_worker_suffix = str(random.randint(100000, 999999))
        fresh_worker_phone = f"9877{rand_worker_suffix}"
        print(f"\n[Test 9] Registering fresh Worker with phone: {fresh_worker_phone}...")
        req_worker = WorkerRegisterRequest(
            full_name="Muthu Plumber",
            phone_number=fresh_worker_phone,
            password="MuthuPassword123!",
            confirm_password="MuthuPassword123!",
            service_categories=["Plumber"],
            skills_description="Master Plumber with 5 years experience",
            experience_years=5,
            service_area="Coimbatore"
        )
        res_w_reg = register_worker(req_worker, db)
        if res_w_reg.access_token and res_w_reg.user:
            passed += 1
            print("  --> PASS: Worker registered successfully without OTP. Access token generated.")
        else:
            print(f"  --> FAIL: Worker registration response missing access_token: {res_w_reg}")

        # ── Test 10: Attempt Cross-Role (Customer registration with Worker Phone) ─
        total += 1
        print("\n[Test 10] Attempting Customer registration with Worker's registered phone...")
        req_cust_cross = CustomerRegisterRequest(
            full_name="Imposter Customer",
            phone_number=fresh_worker_phone,
            password="SomePassword123!",
            confirm_password="SomePassword123!",
            address="Saibaba Colony",
            city="Coimbatore"
        )
        caught_worker_cross_409 = False
        try:
            register_customer(req_cust_cross, db)
        except HTTPException as e:
            if e.status_code == 409 and e.detail == EXACT_MSG:
                caught_worker_cross_409 = True
                print(f"  Caught HTTPException 409 with detail: '{e.detail}'")
        
        if caught_worker_cross_409:
            passed += 1
            print("  --> PASS: Worker phone blocked from registering as Customer with exact message.")
        else:
            print("  --> FAIL: Worker phone was not blocked from Customer registration.")

        # ── Test 11: Direct Login with Registered Accounts (No OTP) ─────────
        total += 1
        print("\n[Test 11] Testing direct password Login for registered users...")
        login_cust = login(LoginRequest(
            identifier=fresh_phone,
            password="SecurePassword123!",
            role="customer"
        ), db)
        login_worker = login(LoginRequest(
            identifier=fresh_worker_phone,
            password="MuthuPassword123!",
            role="worker"
        ), db)

        if login_cust.access_token and login_worker.access_token:
            passed += 1
            print("  --> PASS: Both Customer and Worker logged in successfully using password without OTP.")
        else:
            print("  --> FAIL: Login tokens missing.")

        # ── Test 12: Safe DB IntegrityError Handling ───────────────────────
        total += 1
        print("\n[Test 12] Simulating concurrent duplicate insert triggering DB IntegrityError...")
        duplicate_raw_user = User(
            firebase_uid=f"usr_manual_dup_{fresh_phone}",
            phone_number=fresh_phone, # Identical phone!
            password_hash="fake_hash",
            full_name="Duplicate Raw User",
            role=UserRole.customer
        )
        db.add(duplicate_raw_user)
        try:
            db.commit()
            print("  --> FAIL: Expected DB IntegrityError was not raised!")
        except IntegrityError:
            db.rollback()
            passed += 1
            print("  --> PASS: Database IntegrityError properly caught and session safely rolled back.")

        # ── Test 13: Forgot Password Direct Reset (No OTP) ─────────────────
        total += 1
        print("\n[Test 13] Testing Forgot Password Direct Reset...")
        reset_res = reset_password(ResetPasswordRequest(
            phone_number=fresh_phone,
            new_password="BrandNewPassword2026!",
            confirm_password="BrandNewPassword2026!"
        ), db)

        if reset_res.status == "success":
            # Test logging in with new password
            login_new = login(LoginRequest(
                identifier=fresh_phone,
                password="BrandNewPassword2026!",
                role="customer"
            ), db)
            if login_new.access_token:
                passed += 1
                print("  --> PASS: Password reset without OTP succeeded and new password works for login.")
            else:
                print("  --> FAIL: Login with new password failed.")
        else:
            print(f"  --> FAIL: Password reset failed: {reset_res}")

    finally:
        db.close()

    print("\n" + "=" * 70)
    print(f"TEST RESULTS: {passed}/{total} TESTS PASSED ({(passed/total)*100:.1f}%)")
    print("=" * 70)
    return passed == total

if __name__ == "__main__":
    success = run_tests()
    sys.exit(0 if success else 1)
