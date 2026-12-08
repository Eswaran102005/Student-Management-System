# EduAttend — Student Management & Attendance System

> Production-grade, mobile-first Student Management & Attendance System built with **React 18 + Vite + TypeScript + Tailwind CSS + Framer Motion** and **Node.js + Express + TypeScript + MongoDB Atlas + Mongoose**.

---

## 1. Technology Stack

### Frontend
- **Framework**: React 18 with Vite & TypeScript
- **Styling**: Tailwind CSS with custom academic-glass design tokens
- **Animations**: Framer Motion ("Pulse & Flow" signature animation system)
- **Data Fetching & State**: TanStack Query (React Query v5) + Context API
- **Forms & Validation**: React Hook Form + Zod
- **Icons & Charts**: Lucide React + Recharts
- **HTTP Client**: Axios with automated JWT Bearer & Refresh interceptors

### Backend
- **Runtime & Language**: Node.js with Express.js & TypeScript
- **Database**: MongoDB Atlas with Mongoose (26 structured collections & compound indexes)
- **Authentication**: JWT (Access + Refresh tokens) with bcrypt password hashing
- **Mailing**: Nodemailer for tokenized password resets
- **Reports**: PDFKit (PDF generation) & ExcelJS (Excel streaming)
- **API Documentation**: Interactive Swagger UI (`/api-docs`)

---

## 2. Monorepo Project Architecture

```
student-management-system/
├── frontend/                                  # React 18 SPA (formerly client/)
│   ├── public/
│   ├── src/
│   │   ├── components/                        # Common, Layout, MobileNav, Analytics, Badges
│   │   ├── contexts/                          # AuthContext, ThemeContext, LanguageContext
│   │   ├── hooks/                             # Custom React hooks
│   │   ├── pages/
│   │   │   ├── auth/                          # Login, ForgotPassword, ResetPassword
│   │   │   ├── dashboard/                     # Cascade Filters, Hour Cards, Attendance Drawer
│   │   │   ├── students/                      # Registration, Directory, Profile 360, Bulk Import
│   │   │   ├── leaves/                        # ML / OD and Long Absent Management
│   │   │   ├── reports/                       # Daily, Monthly, Semester & Boost-Up Reports
│   │   │   ├── approvals/                     # Principal Boost-Up & Workflow Approvals
│   │   │   ├── calendar/                      # Levels, Holidays, Hour Splits, Day Orders
│   │   │   ├── masters/                       # Academic Year, Programme, Batch, Semester, Section
│   │   │   ├── admin/                         # User Rights, Features, Notification Templates, System Health
│   │   │   └── portal/                        # Student / Parent Portal
│   │   ├── services/                          # Axios API client with auto-refresh interceptor
│   │   ├── styles/                            # Tokens, Tailwind & Crimson Flow classes
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── Dockerfile                             # Multi-stage Nginx production container
│   └── nginx.conf                             # Hardened Nginx configuration
├── backend/                                   # Node.js + Express API & BullMQ Worker (formerly server/)
│   ├── src/
│   │   ├── config/                            # environment, database (pool), redis (valkey), swagger
│   │   ├── controllers/                       # Modular business logic controllers
│   │   ├── middlewares/                       # auth, security (helmet, rate-limit), idempotency, errorHandler
│   │   ├── models/                            # 26 Mongoose Models with compound indexes
│   │   ├── routes/                            # REST router endpoints & health probes
│   │   ├── services/                          # email, export, notification, queue (BullMQ), mfa
│   │   ├── utils/                             # Argon2id password hashing & verification
│   │   ├── app.ts                             # Express app factory
│   │   ├── server.ts                          # API service entrypoint
│   │   └── worker.ts                          # Dedicated BullMQ background worker entrypoint
│   ├── Dockerfile                             # Multi-stage production container for API & Worker
│   └── prisma/                                # Database schema & seed scripts
├── shared/                                    # Universal TypeScript Types & Schemas
├── terraform/                                 # AWS ap-south-1 Mumbai Infrastructure as Code
│   ├── environments/                          # dev, staging, prod configurations
│   └── modules/                               # vpc, alb, ecs, elasticache_valkey, s3_cloudfront, waf, secrets
├── load-tests/                                # k6 & Native Load Test Benchmarks (500 -> 5,000 VUs)
├── docs/                                      # Architecture Audit, Design System, Database Schema, API Docs
└── docker-compose.yml                         # Local parity orchestration (API, Worker, Valkey, Frontend)
```
│   │   ├── middlewares/                       # JWT auth, RBAC permissions, error handler
│   │   ├── services/                          # PDFKit & ExcelJS report generation
│   │   ├── app.ts                             # Express application factory
│   │   └── server.ts                          # Server listener & database bootstrap
│   └── tests/                                 # Vitest & Supertest integration test suites
├── shared/                                    # Shared TypeScript contracts & schemas
├── docs/
│   ├── DESIGN.md                              # Google Stitch design system & animation guide
│   ├── API_DOCUMENTATION.md                   # REST API specification
│   └── DATABASE_SCHEMA.md                     # MongoDB Atlas collection definitions & ER diagram
├── .env.example
├── README.md
└── package.json
```

---

## 3. Quick Start & Setup

### Prerequisites
- Node.js 18+ or 20+
- Access to MongoDB Atlas (pre-configured in `.env`)

### Installation & Launch
```bash
# 1. Install root, client and server dependencies
npm install

# 2. Start both Frontend and Backend concurrently
npm run dev

# Or run them individually in separate terminal sessions:
npm run dev --workspace=server    # Backend runs on http://localhost:5001
npm run dev --workspace=client    # Frontend runs on http://localhost:3000
```

---

## 4. Default Demo Accounts

All demo accounts share the password **`Password123!`** (or tap the **1-Tap Quick Login** pills on the login screen):

| Role | Email | System Privileges |
|---|---|---|
| **System Admin** | `admin@eduattend.edu` | Master Data, Academic Calendar, User Rights & Permissions, Bulk Wizard |
| **Principal** | `principal@eduattend.edu` | Boost-Up Approvals, Institution Analytics, Consolidated Reports |
| **Staff / Faculty** | `staff1@eduattend.edu` | Hour Attendance Marking, ML/OD Entry, Long Absent, Section Reports |
| **Student** | `student1@eduattend.edu` | Student Portal, Personal Attendance Stats, Online Leave Application |

---

## 5. Key URLs

- **Frontend Application**: [http://localhost:3000](http://localhost:3000)
- **Backend API**: [http://localhost:5001/api/v1](http://localhost:5001/api/v1)
- **Interactive Swagger Documentation**: [http://localhost:5001/api-docs](http://localhost:5001/api-docs)
- **API Health Check**: [http://localhost:5001/api/health](http://localhost:5001/api/health)

---

## 6. Business Rule Highlights

1. **Cascading Dropdowns**: Programme $\to$ Batch $\to$ Section cascade dynamically. Dropdowns unlock with visual pulse indicators.
2. **Attendance Date Picker**: Future dates blocked (`max={today}`); previous semester dates blocked by server.
3. **Day Order Integration**: Selected dates automatically resolve Day Order 1..6 from the calendar engine.
4. **Non-Working Day Blocking**: Non-working and holiday dates display full-width banners and lock attendance marking.
5. **Sequential Registration Numbers**: Auto-generated sequential format: `PRG-BATCH-SEC-0001` (e.g., `BCA-2024-A-0001`).
6. **ML / OD Rules**:
   - `No. of Days >= 1` $\to$ Session locked to **`FULL`**.
   - `No. of Days = 0.5` $\to$ Session selectable as **`FN`** or **`AN`**.
7. **Report File Downloads**: Daily, Monthly, Semester, and Boost-Up reports stream as formatted PDF and Excel files.

