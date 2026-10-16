# Sakthi Seva – Cooperative Gig Services Platform
## Complete Mobile Authentication & Verification System Setup Guide

This guide provides end-to-end instructions for configuring and running the **Flutter Mobile App**, **Firebase Phone Authentication**, **FastAPI Backend**, and **PostgreSQL Database**.

---

## 🏗️ Architecture & Component Overview

```text
┌────────────────────────────────┐
│   Flutter Mobile App (v3.2+)   │
│   Material 3 • Sakthi Seva UI  │
└───────────────┬────────────────┘
                │
        ┌───────┴────────────────────────┐
        ▼                                ▼
┌───────────────────────────┐   ┌───────────────────────────────┐
│   Firebase Phone Auth     │   │      FastAPI Backend (Py3.11) │
│   Real SMS OTP via Carrier│   │      JWT Bearer Validation    │
│   Play Integrity & SHA-1  │   │      RBAC & Profile Control   │
└───────────────────────────┘   └───────────────┬───────────────┘
                                                │
                                                ▼
                                ┌───────────────────────────────┐
                                │      PostgreSQL Database      │
                                │      Users, Profiles, Gigs    │
                                └───────────────────────────────┘
```

---

## 1. Firebase Authentication Setup (Phone Auth)

### Step 1.1: Enable Phone Authentication in Firebase Console
1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select your Firebase Project (e.g. `sakthi-seva-platform`).
3. In the left navigation, go to **Build > Authentication > Sign-in method**.
4. Click on **Phone**, toggle **Enable**, and save.

### Step 1.2: Add Free Development Test Phone Numbers (Zero Cost)
To test SMS authentication without burning carrier SMS limits or triggering rate limits:
1. In the **Phone** provider settings in Firebase Console, expand **Phone numbers for testing**.
2. Add:
   - **Phone number:** `+91 9999999999`
   - **Verification code (6 digits):** `123456`
3. Click **Add**. You can now test the full flow instantly and deterministically.

### Step 1.3: Generate and Register Android SHA-1 & SHA-256 Fingerprints
Phone Auth on Android requires SHA fingerprints for Play Integrity / SafetyNet verification.
In your terminal, navigate to the Android directory of your Flutter project and run:

```bash
# On Windows PowerShell
cd flutter_app/android
./gradlew signingReport
```

Copy the **SHA-1** and **SHA-256** values from the `debug` variant.
In the Firebase Console:
1. Go to **Project Settings > General > Your apps**.
2. Select your Android app (`com.sakthiseva.app`).
3. Click **Add fingerprint**, paste SHA-1, and save.
4. Click **Add fingerprint**, paste SHA-256, and save.
5. Download the updated **`google-services.json`** and place it in:
   `flutter_app/android/app/google-services.json`.

---

## 2. FastAPI Backend Setup (Python 3.10+)

### Step 2.1: Download Firebase Service Account Key
1. In Firebase Console, go to **Project Settings > Service accounts**.
2. Click **Generate new private key**.
3. Save the downloaded JSON file as:
   `fastapi_backend/serviceAccountKey.json`.

*(Note: During development, if this file is not yet present, the backend automatically provides development fallback for test tokens).*

### Step 2.2: Setup Python Virtual Environment & Dependencies

```bash
cd fastapi_backend

# 1. Create and activate virtual environment
python -m venv venv

# Windows:
venv\Scripts\activate

# macOS / Linux:
# source venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt
```

### Step 2.3: Configure `.env`
Copy `.env.example` to `.env`:
```env
ENVIRONMENT=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/sakthi_seva_db
FIREBASE_CREDENTIALS_PATH=serviceAccountKey.json
```

---

## 3. PostgreSQL Database Initialization

1. Ensure PostgreSQL is installed and running on your machine:
   ```bash
   psql -U postgres -c "CREATE DATABASE sakthi_seva_db;"
   ```
2. Run the DDL migration script:
   ```bash
   psql -U postgres -d sakthi_seva_db -f schema.sql
   ```
3. Start the FastAPI backend server:
   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```
4. Access the interactive OpenAPI docs:
   - **Swagger UI:** [http://localhost:8000/docs](http://localhost:8000/docs)
   - **Health Check:** [http://localhost:8000/health](http://localhost:8000/health)

---

## 4. Flutter Mobile App Execution

### Step 4.1: Install Dependencies
```bash
cd flutter_app
flutter pub get
```

### Step 4.2: Network Configuration for Emulators
- **Android Emulator:** Automatically connects to host machine backend via `http://10.0.2.2:8000` (pre-configured in `api_service.dart`).
- **iOS Simulator / Chrome:** Connects via `http://localhost:8000`.
- **Physical Device:** Pass your local Wi-Fi IP address at compile time:
  ```bash
  flutter run --dart-define=API_BASE_URL=http://192.168.1.50:8000
  ```

### Step 4.3: Run the App
```bash
flutter run
```

---

## 5. Screen-by-Screen User Flow Verification

| Screen | Title / Function | Testing Action | Expected Result |
| :--- | :--- | :--- | :--- |
| **Screen 1** | **Welcome Screen** | Tap **"Get Started →"** or **"Login"** | Navigates to Screen 2. |
| **Screen 2** | **Mobile Number Login** | Enter `9999999999`, check consent box, tap **"Send OTP"** | Validates 10-digit Indian pattern, triggers Firebase Phone Auth, routes to Screen 3. |
| **Screen 3** | **OTP Verification** | Shows `+91 ******9999`. Enter `123456`. | 30s countdown active, verify button enables, validates with Firebase, routes based on user role. |
| **Screen 4** | **User Registration** | New users choose **Customer** or **Worker** tab. | Fills details (Worker selects from 10 trade chips), submits to FastAPI + PostgreSQL. |
| **Screen 5A**| **Customer Dashboard** | Returning or newly registered customer. | Displays greetings, 10 trade categories, and active bookings. |
| **Screen 5B**| **Worker Dashboard** | Approved worker account. | Shows online/offline toggle, daily earnings, and nearby job requests. |
| **Screen 5C**| **Pending Verification**| Newly submitted worker account. | Displays *"Your profile is under verification"*, 4-stage timeline, helpline number, and refresh button. |
| **Screen 5D**| **Admin Dashboard** | Admin or Helpline authorized user. | Displays pending worker queue with **Approve** and **Reject** controls. |

---

## 6. Security & Production Checklist

1. **Never commit `serviceAccountKey.json` or `.env`** to Git version control.
2. **Never expose OTPs in logs or UI toasts**; use Firebase's standard SMS protocol.
3. In production, disable testing phone numbers in the Firebase Console and configure billing alerts for carrier SMS.
4. Set up an SSL certificate (`https://`) on your production FastAPI deployment (e.g. on Google Cloud Run or AWS ECS).
