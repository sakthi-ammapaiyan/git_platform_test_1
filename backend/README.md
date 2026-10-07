# TaskStream — Digital Service Marketplace Backend

Node.js, Express.js, and Firebase Admin SDK backend service for the TaskStream Digital Service Marketplace.

## 📁 Project Architecture

```text
backend/
├── src/
│   ├── config/
│   │   └── firebase.js                 # Firebase Admin SDK & Fallback Manager
│   ├── controllers/                    # Request controllers for each module
│   │   ├── adminController.js
│   │   ├── authController.js
│   │   ├── bookingController.js
│   │   ├── customerController.js
│   │   ├── emergencyBookingController.js
│   │   ├── notificationController.js
│   │   ├── reviewController.js
│   │   ├── serviceController.js
│   │   └── workerController.js
│   ├── routes/                         # Express API route declarations
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── bookingRoutes.js
│   │   ├── customerRoutes.js
│   │   ├── emergencyBookingRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── reviewRoutes.js
│   │   ├── serviceRoutes.js
│   │   └── workerRoutes.js
│   ├── middleware/
│   │   └── authMiddleware.js           # JWT & Role Access Control (customer, worker, admin)
│   ├── services/
│   │   └── firestoreService.js         # Unified Firestore CRUD Service & Memory Cache
│   └── server.js                       # Express Server Entrypoint
├── .env                                # Environment Configuration
├── .env.example                        # Template for Environment Variables
├── .gitignore                          # Git Exclusions
├── package.json                        # Node.js dependencies and scripts
└── README.md                           # Documentation
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 2. Install Dependencies
```bash
cd backend
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:
```env
PORT=5000
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
JWT_SECRET=super_secret_jwt_key_taskstream_2026
NODE_ENV=development
```

### 4. Run Development Server
```bash
npm run dev
```

Server runs on: **`http://localhost:5000`**  
Health Check: **`GET http://localhost:5000/api/health`**

---

## 📡 API Endpoints Overview

| Module | Route Path | Description |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Service status check |
| **Auth** | `POST /api/auth/register` | Register new user |
| **Auth** | `POST /api/auth/login` | Login user & get JWT token |
| **Auth** | `GET /api/auth/me` | Fetch active user profile |
| **Customer** | `GET /api/customers/profile` | Customer profile |
| **Customer** | `GET /api/customers/search-services` | Search workers by skill & location |
| **Customer** | `GET /api/customers/recommendations` | Top rated worker recommendations |
| **Worker** | `GET /api/workers/profile` | Worker profile & skills |
| **Worker** | `GET /api/workers/requests` | Worker booking requests |
| **Worker** | `GET /api/workers/earnings` | Worker earnings summary |
| **Bookings** | `POST /api/bookings` | Create new service booking |
| **Bookings** | `PUT /api/bookings/:id/accept` | Accept booking request |
| **Bookings** | `PUT /api/bookings/:id/complete` | Mark booking completed |
| **Emergency** | `POST /api/emergency-bookings` | Instant high-priority dispatch |
| **Admin** | `GET /api/admin/dashboard` | Platform aggregated metrics |
| **Admin** | `GET /api/admin/workers` | Worker management |
| **Reviews** | `POST /api/reviews` | Submit rating & feedback |
| **Notifications** | `GET /api/notifications` | User alerts feed |

---

## 💻 Frontend Integration

In your web frontend client applications (`pages/customer.html`, `pages/worker.html`, `pages/admin.html`), target:

```js
const API_BASE_URL = "http://localhost:5000/api";
```
