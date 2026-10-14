# Digital Service Marketplace – Secure Mobile Authentication System

A production-grade, responsive **Digital Service Marketplace** authentication system built with **React + Vite + TypeScript**, **Tailwind CSS**, and **Firebase** (Firebase Authentication with real-time SMS OTP, Cloud Firestore, and Cloud Functions).

Bilingual support is built-in for both **English** and **Tamil (தமிழ்)** with a single-click language switcher.

---

## 🌟 Key Features

1. **Real-Time Mobile SMS OTP Authentication**:
   - Uses genuine Firebase Phone Authentication (`RecaptchaVerifier` and `signInWithPhoneNumber`).
   - Dedicated 6-digit OTP verification screen with automatic focus movement, backspace handling, and clipboard paste support.
   - Resend timer cooldown (60 seconds) with rate limit abuse prevention.
   - Masked phone number formatting (e.g. `+91 98*** **210`).
   - Sandbox support for Firebase authorized test numbers (e.g. `+91 9999999999` with code `123456`) allowing zero-cost carrier testing.

2. **Role-Based Architecture**:
   - **Customer**: Immediate access to home repair categories, bookings, and verified customer dashboard (`/customer/dashboard`).
   - **Worker**: Service worker registration with skills. Starts with `pending` status requiring cooperative admin review before accepting live jobs (`/worker/dashboard`).
   - **Admin**: Guarded control console (`/admin/dashboard`). The `admin` role is strictly unselectable during public registration and must be provisioned via trusted Firebase Admin custom claims.

3. **Enterprise Security & Firestore Rules**:
   - Least-privilege Firestore Security Rules (`firestore.rules`) with validator functions.
   - Immutable UIDs and server-side verified phone number checks.
   - Automatic account suspension controls for compromised accounts.
   - Bot protection powered by Firebase reCAPTCHA.

4. **Bilingual User Experience**:
   - Full toggleable support for **English** and **Tamil (தமிழ்)** across all authentication pages, error messages, and dashboard views.

---

## 🏗️ Project Structure

```text
digital-service-marketplace/
│
├── src/                                  # React + Vite + TypeScript Source
│   ├── components/
│   │   ├── PhoneInput.tsx                # Country code selector (+91 default) & input
│   │   ├── OtpInput.tsx                  # 6-digit auto-advancing OTP input
│   │   ├── ProtectedRoute.tsx            # Route guard for auth, role & phone verification
│   │   ├── LoadingSpinner.tsx            # Tailwind animated spinner
│   │   ├── Navbar.tsx                    # Header with branding & session controls
│   │   └── LanguageToggle.tsx            # English / Tamil switch button
│   ├── pages/
│   │   ├── LoginPage.tsx                 # Step 1: Mobile login & account verification
│   │   ├── RegisterPage.tsx              # Step 2: Customer / Worker registration form
│   │   ├── VerifyOtpPage.tsx             # Step 4: 6-digit SMS OTP verification & resend
│   │   ├── CustomerDashboard.tsx         # Customer portal & services catalog
│   │   ├── WorkerDashboard.tsx           # Worker portal & cooperative review banner
│   │   └── AdminDashboard.tsx            # Admin governance console & worker approvals
│   ├── services/
│   │   ├── firebase.ts                   # Firebase client SDK initialization
│   │   ├── authService.ts                # Phone Auth, reCAPTCHA & error mapping
│   │   └── userService.ts                # Firestore profile CRUD & lookups
│   ├── context/
│   │   ├── AuthContext.tsx               # Persistent user auth state & session recovery
│   │   └── LanguageContext.tsx           # English & Tamil translations dictionary
│   ├── hooks/
│   │   └── useAuth.ts                    # Auth convenience hook
│   ├── types/
│   │   └── user.ts                       # TypeScript interfaces for profiles and roles
│   ├── tests/
│   │   └── acceptance.test.ts            # Acceptance test suite (12 criteria verified)
│   ├── App.tsx                           # App router & protected route configuration
│   └── main.tsx                          # React entrypoint
│
├── functions/                            # Firebase Cloud Functions (TypeScript)
│   ├── src/
│   │   └── index.ts                      # Admin claim setter, worker approval & suspension
│   ├── package.json
│   └── tsconfig.json
│
├── firestore.rules                       # Production Firestore Security Rules
├── firestore.indexes.json                # Compound query indexes
├── firebase.json                         # Firebase hosting, firestore & emulator configuration
├── .env.example                          # Environment variable template
└── package.json                          # Project orchestrator
```

---

## 🚀 Step-by-Step Setup Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher (v20+ recommended)
- **npm**: v9.0.0 or higher
- **Firebase CLI** (optional for deployment): `npm install -g firebase-tools`

### 2. Install Dependencies
Run from the root directory:
```bash
npm install
cd frontend && npm install
```

### 3. Firebase Console Configuration
To enable live SMS OTP on your Firebase project:

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. In the left sidebar, navigate to **Build > Authentication > Sign-in method**:
   - Enable **Phone** authentication.
3. Add **Authorized Domains** (under Authentication > Settings > Authorized domains):
   - Add `localhost` (do not include protocol or port).
4. Configure **Phone numbers for testing** (Optional, highly recommended for development):
   - Click "Phone numbers for testing" in the Phone provider settings.
   - Add Phone Number: `+91 9999999999`
   - Add Test Verification Code: `123456`
   - *This allows instant login and verification during development without consuming SMS quotas or carrier charges!*
5. Enable **Cloud Firestore** in test or production mode in your preferred region.
6. Obtain your Web App configuration keys from **Project Settings > General > Your Apps > Web App (`</>`)**.

### 4. Configure Environment Variables
Copy `.env.example` to `.env` in `frontend/`:
```bash
cp .env.example frontend/.env
```
Fill in your Firebase keys in `frontend/.env`:
```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abcdef123456
```

> **Security Note**: Never expose Firebase Admin SDK service account private keys in frontend `.env` files.

---

## 💻 Running the Application

### Start Development Server
```bash
npm run dev
# or from frontend folder:
cd frontend && npm run dev
```
Open **`http://localhost:3000`** in your browser.

---

## 🧪 Acceptance Test Suite

The project includes an automated test suite verifying all 12 acceptance criteria specified:
1. New user registration with valid mobile number.
2. Real / Sandbox SMS OTP requested via Firebase Phone Auth.
3. Correct OTP verification creates Firestore profile with `phoneVerified: true`.
4. Incorrect OTP shows clear error: *"Incorrect OTP. Please enter the correct verification code."*
5. Expired OTP handling and 60-second cooldown resend.
6. Registered user login via mobile lookup and OTP.
7. Customer cannot access Worker or Admin dashboards.
8. Worker cannot access Admin dashboard.
9. Public users cannot create Admin accounts.
10. Unverified users blocked from protected dashboards.
11. Page reload preserves persistent session.
12. Logout revokes authentication and clears session.

Run tests:
```bash
cd frontend && npx vitest run
```

---

## 🌐 Deploying to Firebase

### Deploy Firestore Security Rules & Indexes:
```bash
firebase deploy --only firestore
```

### Deploy Cloud Functions:
```bash
cd functions && npm run build
firebase deploy --only functions
```

### Build & Deploy Frontend Hosting:
```bash
cd frontend && npm run build
firebase deploy --only hosting
```
