# TaskStream — Digital Service Marketplace (Full-Stack Prototype)

Full-stack **Digital Service Marketplace** application built with React, Vite, Tailwind CSS, Node.js, Express.js, and Firebase Admin SDK / Firestore.

---

## 🏗️ Architecture & Project Structure

```text
digital-service-marketplace/
│
├── frontend/                           # React + Vite + Tailwind CSS Frontend
│   ├── src/
│   │   ├── components/                 # Navbar, Sidebar, Modal, StatusBadge, RatingStars
│   │   ├── context/                    # AuthContext (Role session management)
│   │   ├── pages/                      # LandingPage, Login, Register, Customer/Worker/Admin views
│   │   ├── services/                   # Firebase Client SDK & Axios API Instance
│   │   ├── App.jsx                     # Router & Protected Route Guards
│   │   └── main.jsx                    # React Entrypoint
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── backend/                            # Node.js + Express + Firebase Admin API
│   ├── src/
│   │   ├── config/                     # Firebase Admin SDK Configuration
│   │   ├── controllers/                # Auth, Customer, Worker, Admin, Booking, Review controllers
│   │   ├── middleware/                 # JWT Authentication & Role Authorization
│   │   ├── routes/                     # Express REST API routes
│   │   ├── services/                   # Firestore CRUD Service & Memory Cache
│   │   └── server.js                   # Express App Entrypoint
│   ├── .env.example
│   └── package.json
│
├── package.json                        # Root Package Orchestrator (npm run dev)
└── README.md
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 2. Install Dependencies
Run from the root project directory:
```bash
npm run install:all
```
*Or install individually:*
```bash
cd frontend && npm install
cd ../backend && npm install
```

### 3. Environment Setup
Create `.env` in both `frontend/` and `backend/` using `.env.example`:

**`frontend/.env`**:
```env
VITE_FIREBASE_API_KEY=AIzaSy_demo_key
VITE_FIREBASE_AUTH_DOMAIN=taskstream-app-demo.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=taskstream-app-demo
VITE_FIREBASE_STORAGE_BUCKET=taskstream-app-demo.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789012
VITE_FIREBASE_APP_ID=1:123456789012:web:abc123def456
VITE_API_URL=http://localhost:5000/api
```

**`backend/.env`**:
```env
PORT=5000
FIREBASE_PROJECT_ID=taskstream-app-demo
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@taskstream-app-demo.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY=""
JWT_SECRET=super_secret_jwt_key_taskstream_2026
NODE_ENV=development
```

### 4. Run Full-Stack Development Application
From the root directory:
```bash
npm run dev
```
- **Frontend App**: `http://localhost:3000`
- **Backend Express API**: `http://localhost:5000/api`
- **API Health Check**: `http://localhost:5000/api/health`

---

## 👥 Demo Logins & Test Accounts

| Role | Mobile Number | Password | Default Redirect |
| :--- | :--- | :--- | :--- |
| **Customer** | `9876543210` | `123456` | `/customer/dashboard` |
| **Worker** | `9876543212` | `123456` | `/worker/dashboard` |
| **Admin** | `9876543299` | `123456` | `/admin/dashboard` |

---

## 🔒 Role-Based Authorization
- **Customer**: Access to `/customer/dashboard`, `/customer/services`, `/customer/bookings`, `/customer/emergency`.
- **Worker**: Access to `/worker/dashboard`, `/worker/requests`, `/worker/jobs`, `/worker/availability`, `/worker/earnings`.
- **Admin**: Access to `/admin/dashboard`, `/admin/customers`, `/admin/workers`, `/admin/services`, `/admin/bookings`.
