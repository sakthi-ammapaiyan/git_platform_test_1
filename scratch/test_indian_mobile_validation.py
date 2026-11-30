"""
Automated Test Suite: Strict Indian Mobile Number Validation & Duplicate Enforcement
Tests all requirements across FastAPI backend, database constraints, and model layers.
"""

import os
import sys
import uuid
import sqlite3

# Disable SQLAlchemy C-extensions BEFORE any other imports to prevent DLL block
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

# Ensure both workspace root and fastapi_backend directory are in sys.path
WORKSPACE_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if WORKSPACE_ROOT not in sys.path:
    sys.path.insert(0, WORKSPACE_ROOT)

FASTAPI_DIR = os.path.join(WORKSPACE_ROOT, "fastapi_backend")
if FASTAPI_DIR not in sys.path:
    sys.path.insert(0, FASTAPI_DIR)

from fastapi.testclient import TestClient
from fastapi_backend.main import app
from fastapi_backend.security import normalize_and_validate_indian_mobile, COMMON_DUMMY_NUMBERS

# Terminal formatting
GREEN = "\033[92m"
RED = "\033[91m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"

passed_tests = 0
failed_tests = 0
test_records = []

def record_result(category: str, test_name: str, passed: bool, detail: str = ""):
    global passed_tests, failed_tests, test_records
    if passed:
        passed_tests += 1
        status_str = f"{GREEN}✓ PASS{RESET}"
    else:
        failed_tests += 1
        status_str = f"{RED}✗ FAIL{RESET}"
    
    print(f"  {status_str} | {test_name} {f'({detail})' if detail else ''}")
    test_records.append({
        "category": category,
        "test_name": test_name,
        "passed": passed,
        "detail": detail
    })

def run_all_tests():
    global passed_tests, failed_tests
    print(f"\n{BOLD}{CYAN}========================================================================{RESET}")
    print(f"{BOLD}{CYAN}      SAKTHI SEVA - STRICT INDIAN MOBILE VALIDATION TEST SUITE          {RESET}")
    print(f"{BOLD}{CYAN}========================================================================{RESET}\n")

    client = TestClient(app)

    # -------------------------------------------------------------
    # Category 1: Unit Validation (normalize_and_validate_indian_mobile)
    # -------------------------------------------------------------
    print(f"{BOLD}[1] Security Function Unit Tests (normalize_and_validate_indian_mobile){RESET}")
    cat1 = "Unit Validation"

    # 1.1 Valid Indian Mobile Numbers
    valid_cases = [
        ("9845123456", "9845123456", "10-digit standard (starts with 9)"),
        ("8765432109", "8765432109", "10-digit standard (starts with 8)"),
        ("7654321098", "7654321098", "10-digit standard (starts with 7)"),
        ("6543210987", "6543210987", "10-digit standard (starts with 6)"),
        ("+91 98451 23456", "9845123456", "+91 with spaces"),
        ("+91-87654-32109", "8765432109", "+91 with hyphens"),
        ("+917654321098", "7654321098", "+91 compact"),
        ("916543210987", "6543210987", "12-digit 91 prefix"),
        ("09845123456", "9845123456", "11-digit 0 trunk prefix"),
        ("  +91 9845123456  ", "9845123456", "Leading & trailing whitespace"),
        ("(+91) 9845123456", "9845123456", "Parentheses formatted"),
    ]
    for inp, expected, desc in valid_cases:
        valid, norm, err = normalize_and_validate_indian_mobile(inp)
        record_result(cat1, f"Accept valid: {desc} ('{inp}')", valid and norm == expected, f"normalized={norm}")

    # 1.2 Invalid Formats (letters, special chars, invalid length, invalid start digits)
    invalid_cases = [
        ("9845abc123", "Contains alphabetical characters"),
        ("9845@12345", "Contains special symbol @"),
        ("9845#12345", "Contains special symbol #"),
        ("984512345", "9 digits (shorter than 10)"),
        ("98451234567", "11 digits without valid trunk prefix (longer than 10)"),
        ("5845123456", "Starting digit 5 (must be 6-9)"),
        ("4845123456", "Starting digit 4 (must be 6-9)"),
        ("3845123456", "Starting digit 3 (must be 6-9)"),
        ("2845123456", "Starting digit 2 (must be 6-9)"),
        ("1845123456", "Starting digit 1 (must be 6-9)"),
        ("0845123456", "Starting digit 0 (must be 6-9)"),
        ("+1 9845123456", "Non-Indian international country code (+1)"),
        ("+44 9845123456", "Non-Indian international country code (+44)"),
        ("++919845123456", "Malformed double plus prefix"),
        ("", "Empty string"),
        ("   ", "Whitespace only"),
    ]
    for inp, desc in invalid_cases:
        valid, norm, err = normalize_and_validate_indian_mobile(inp)
        record_result(
            cat1,
            f"Reject invalid: {desc} ('{inp}')",
            not valid and err == "Enter a valid 10-digit Indian mobile number.",
            f"error='{err}'"
        )

    # 1.3 Common Dummy / Test Numbers Rejection
    cat_dummy = "Dummy Rejection"
    print(f"\n{BOLD}[2] Common Dummy / Test Numbers Rejection Tests{RESET}")
    dummy_cases = [
        ("0000000000", "All zeros"),
        ("1111111111", "All ones"),
        ("2222222222", "All twos"),
        ("3333333333", "All threes"),
        ("4444444444", "All fours"),
        ("5555555555", "All fives"),
        ("6666666666", "All sixes"),
        ("7777777777", "All sevens"),
        ("8888888888", "All eights"),
        ("9999999999", "All nines"),
        ("1234567890", "Sequential 1-0"),
        ("0123456789", "Sequential 0-9"),
        ("9876543210", "Reverse sequential 9-0"),
        ("0987654321", "Reverse sequential 0-1"),
        ("1122334455", "Repeated digit pairs"),
        ("1212121212", "Alternating digits"),
    ]
    for dummy, desc in dummy_cases:
        valid, norm, err = normalize_and_validate_indian_mobile(dummy)
        record_result(
            cat_dummy,
            f"Reject dummy: {desc} ('{dummy}')",
            not valid and err == "Enter a valid 10-digit Indian mobile number.",
            f"error='{err}'"
        )

    # -------------------------------------------------------------
    # Category 2: FastAPI Backend Endpoint Verification
    # -------------------------------------------------------------
    cat_api = "FastAPI Endpoints"
    print(f"\n{BOLD}[3] Live FastAPI Endpoint Format Validation Tests (/api/auth/check-phone){RESET}")

    endpoint_cases = [
        ("9845abc123", 400, "Enter a valid 10-digit Indian mobile number.", "Letters rejected"),
        ("1234567890", 400, "Enter a valid 10-digit Indian mobile number.", "Dummy 1234567890 rejected"),
        ("9876543210", 400, "Enter a valid 10-digit Indian mobile number.", "Dummy 9876543210 rejected"),
        ("0000000000", 400, "Enter a valid 10-digit Indian mobile number.", "Dummy 0000000000 rejected"),
        ("1111111111", 400, "Enter a valid 10-digit Indian mobile number.", "Dummy 1111111111 rejected"),
        ("2222222222", 400, "Enter a valid 10-digit Indian mobile number.", "Dummy 2222222222 rejected"),
        ("5845123456", 400, "Enter a valid 10-digit Indian mobile number.", "Start digit 5 rejected"),
        ("984512345", 400, "Enter a valid 10-digit Indian mobile number.", "Short 9-digit rejected"),
    ]
    for phone_inp, exp_status, exp_msg, desc in endpoint_cases:
        res = client.post("/api/auth/check-phone", json={"phone_number": phone_inp})
        data = res.json()
        passed = (res.status_code == exp_status) and (data.get("detail") == exp_msg)
        record_result(
            cat_api,
            f"/api/auth/check-phone: {desc} ('{phone_inp}')",
            passed,
            f"HTTP {res.status_code}, detail='{data.get('detail')}'"
        )

    # -------------------------------------------------------------
    # Category 3: Duplicate Phone Detection Across Roles
    # -------------------------------------------------------------
    cat_dup = "Duplicate Detection"
    print(f"\n{BOLD}[4] Duplicate Phone Detection & Cross-Role Registration Lock{RESET}")

    # 3.1 Check existing baseline user (Ramesh Kumar: 9845112233)
    res = client.post("/api/auth/check-phone", json={"phone_number": "+91 98451 12233"})
    data = res.json()
    is_dup_detected = (
        res.status_code == 200
        and data.get("exists") is True
        and data.get("message") == "This mobile number is already registered."
    )
    record_result(
        cat_dup,
        "Duplicate check for existing user Ramesh Kumar (+91 98451 12233)",
        is_dup_detected,
        f"exists={data.get('exists')}, message='{data.get('message')}', role={data.get('role')}"
    )

    # 3.2 Check available fresh valid phone
    fresh_suffix = f"{uuid.uuid4().int % 100000000:08d}"
    fresh_phone = f"96{fresh_suffix}"
    res = client.post("/api/auth/check-phone", json={"phone_number": fresh_phone})
    data = res.json()
    is_fresh_avail = (
        res.status_code == 200
        and data.get("exists") is False
        and "available" in data.get("message", "").lower()
    )
    record_result(
        cat_dup,
        f"Available check for unassigned number ('{fresh_phone}')",
        is_fresh_avail,
        f"exists={data.get('exists')}, message='{data.get('message')}'"
    )

    # 3.3 Register new Customer with fresh phone
    reg_cust_payload = {
        "full_name": "Kavita Senthil",
        "phone_number": f"+91-{fresh_phone[:5]}-{fresh_phone[5:]}",
        "password": "SecurePassword@123",
        "confirm_password": "SecurePassword@123",
        "address": "Gandhipuram, Coimbatore",
        "city": "Coimbatore"
    }
    res_reg = client.post("/api/auth/register-customer", json=reg_cust_payload)
    cust_data = res_reg.json()
    cust_success = (res_reg.status_code == 201) and ("access_token" in cust_data)
    record_result(
        cat_dup,
        f"Register Customer with valid formatted phone '+91-{fresh_phone[:5]}-{fresh_phone[5:]}'",
        cust_success,
        f"HTTP {res_reg.status_code}, phone_number={cust_data.get('user', {}).get('phoneNumber')}"
    )

    # 3.4 Duplicate Customer Registration attempt with SAME phone -> HTTP 409
    res_dup_cust = client.post("/api/auth/register-customer", json={
        "full_name": "Duplicate Customer Attempt",
        "phone_number": fresh_phone,
        "password": "SecurePassword@123",
        "confirm_password": "SecurePassword@123"
    })
    dup_cust_data = res_dup_cust.json()
    is_dup_cust_rejected = (
        res_dup_cust.status_code == 409
        and dup_cust_data.get("detail") == "This mobile number is already registered."
    )
    record_result(
        cat_dup,
        "Reject duplicate Customer registration with same phone (HTTP 409)",
        is_dup_cust_rejected,
        f"HTTP {res_dup_cust.status_code}, detail='{dup_cust_data.get('detail')}'"
    )

    # 3.5 Cross-Role Registration attempt: Register as WORKER with SAME customer phone -> HTTP 409
    res_cross_worker = client.post("/api/auth/register-worker", json={
        "full_name": "Cross Role Worker Attempt",
        "phone_number": f"0{fresh_phone}",  # trunk prefix formatted
        "password": "SecurePassword@123",
        "confirm_password": "SecurePassword@123",
        "service_categories": ["Plumber"]
    })
    cross_worker_data = res_cross_worker.json()
    is_cross_rejected = (
        res_cross_worker.status_code == 409
        and cross_worker_data.get("detail") == "This mobile number is already registered."
    )
    record_result(
        cat_dup,
        "Reject Worker registration when phone already registered as Customer (Cross-Role 409)",
        is_cross_rejected,
        f"HTTP {res_cross_worker.status_code}, detail='{cross_worker_data.get('detail')}'"
    )

    # -------------------------------------------------------------
    # Category 4: Database Preservation & Integrity
    # -------------------------------------------------------------
    cat_db = "Database Integrity"
    print(f"\n{BOLD}[5] Database Preservation & Constraints Verification{RESET}")

    conn = sqlite3.connect(os.path.join(WORKSPACE_ROOT, "sakthi_seva.db"))
    cursor = conn.cursor()

    # Total user accounts preserved
    cursor.execute("SELECT count(*) FROM users")
    total_users = cursor.fetchone()[0]
    record_result(
        cat_db,
        f"Database user preservation check (Total accounts: {total_users})",
        total_users >= 30,
        f"user_count={total_users}"
    )

    # Baseline accounts check
    cursor.execute("SELECT full_name, phone_number, role FROM users WHERE phone_number = '9845112233'")
    ramesh = cursor.fetchone()
    record_result(
        cat_db,
        "Baseline Customer record intact (Ramesh Kumar: 9845112233)",
        ramesh is not None and ramesh[0] == "Ramesh Kumar",
        f"record={ramesh}"
    )

    cursor.execute("SELECT full_name, phone_number, role FROM users WHERE phone_number = '9876543211'")
    murugan = cursor.fetchone()
    record_result(
        cat_db,
        "Baseline Worker record intact (Murugan Electrician: 9876543211)",
        murugan is not None,
        f"record={murugan}"
    )

    # Database Unique Index check
    cursor.execute("PRAGMA index_list('users')")
    indexes = cursor.fetchall()
    has_unique = any(idx[2] == 1 and ('phone' in idx[1] or 'uq' in idx[1]) for idx in indexes)
    record_result(
        cat_db,
        "Database-level unique constraint on normalized phone_number active",
        has_unique,
        f"indexes={[idx[1] for idx in indexes if idx[2] == 1]}"
    )

    conn.close()

    # -------------------------------------------------------------
    # Summary Report
    # -------------------------------------------------------------
    total_tests = passed_tests + failed_tests
    print(f"\n{BOLD}{CYAN}========================================================================{RESET}")
    print(f"{BOLD}TOTAL TESTS: {total_tests} | {GREEN}PASSED: {passed_tests}{RESET} | {RED if failed_tests else GREEN}FAILED: {failed_tests}{RESET}")
    print(f"{BOLD}{CYAN}========================================================================{RESET}\n")

    return failed_tests == 0

if __name__ == "__main__":
    success = run_all_tests()
    sys.exit(0 if success else 1)
