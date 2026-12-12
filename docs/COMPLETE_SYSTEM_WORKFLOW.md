# COMPLETE_SYSTEM_WORKFLOW.md — EduAttend Student Management & Attendance System

This document describes the verified, end-to-end implemented workflow of **EduAttend**, aligned with the primary business reference (`Student_Attendance_Total_Workflow_Diagram.pdf`). Every step below maps directly to active frontend routes, backend API endpoints, Prisma MongoDB persistence, and automated integration tests.

---

## Workflow Stage 1: Authentication, OTP Verification & Role-Based Dashboard

```
User / Student -> Login / Self-Registration / Invitation
  ├── Login (`POST /api/v1/auth/login`)
  │     ├── Valid Credentials -> MFA Check (`mfaRequired` -> `POST /api/v1/auth/mfa/verify-login`)
  │     └── Access JWT + Refresh JWT (with unique `jti`) + `UserSession` record
  ├── Role & Permission Load (`GET /api/v1/auth/me` + `Permission` matrix / Super Admin override)
  │     ├── Student -> Redirects to `/portal` (`StudentPortalPage`)
  │     └── Admin / Super Admin / Principal / HOD / Faculty / Staff -> `/` (`DashboardPage`)
  ├── Student Self-Registration (`/register`)
  │     ├── `POST /api/v1/auth/student/register/send-otp` -> 6-digit OTP (30s TTL, hashed via Argon2id/crypto hash, SMTP dispatch, zero UI exposure)
  │     ├── `POST /api/v1/auth/student/register/verify-otp` -> Single-use verification ticket (5-attempt lockout on failures)
  │     └── `POST /api/v1/auth/student/register/submit` -> Validates cascading hierarchy -> `PENDING_APPROVAL` -> Admin approval provisions `Student` + `User` + notification
  └── Institutional Staff Invitation (`/accept-invitation`)
        └── Admin/Principal invites HOD/Faculty/Staff -> Invite Token -> Email OTP -> Mandatory MFA setup -> Profile activation
```

**Implemented Security & Session Controls**:
- Refresh token rotation (`POST /api/v1/auth/refresh`) updates `eduattend_refresh_token` and revokes replayed tokens; concurrency lock prevents duplicate refresh races.
- Password reset (`POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`) and password change (`POST /api/v1/auth/change-password`) revoke existing sessions and invalidate Redis permission caches (`user:perm:<userId>`).
- Admin/Security account controls prevent privilege escalation (non-`Super Admin` cannot create or modify `Admin`/`Super Admin` accounts) and self-modification.

---

## Workflow Stage 2: Academic Setup, Student Onboarding & Calendar Configuration

```
Academic Setup (`/masters` -> `MastersPage`)
  ├── Academic Years (`/api/v1/masters/academic-years`)
  ├── Programmes (`/api/v1/masters/programmes`, department-scoped)
  ├── Batches (`/api/v1/masters/batches`, linked to Programme)
  ├── Semesters (`/api/v1/masters/semesters`, linked to Academic Year & active dates)
  └── Sections (`/api/v1/masters/sections`, linked to Batch)

Student Onboarding (`/students` -> `StudentRegistrationPage` / `/bulk-import` -> `BulkImportWizardPage`)
  ├── Cascading Dropdowns: Department -> Programme -> Batch -> Section (`/api/v1/masters/cascading`)
  ├── Sequential Register Number Allocation (`${progCode}-${batchYear}-${secCode}-${seq}`)
  ├── Single Admission (`POST /api/v1/students`) & Bulk CSV Intake (`POST /api/v1/bulk/students/preview`, `POST /api/v1/bulk/students/confirm`)
  └── Student Status Sync (`ACTIVE`, `LONG_ABSENT`, `DISCONTINUED`, `INACTIVE` synchronized with `User.status`)

Calendar & Academic Configuration (`/calendar` -> `CalendarPage`)
  ├── Holidays (`/api/v1/calendar/holidays`) & Non-Working Days (`/api/v1/calendar/non-working-days`)
  ├── Calendar Levels, Hours (`HourMapping`), Activities & Sub-Activities
  ├── Working Day Splits & Course Calendar Config
  └── Day Order Generation & Query (`GET /api/v1/calendar/day-orders`, `POST /api/v1/calendar/generate-day-orders`)
```

---

## Workflow Stage 3: Daily Attendance Entry & Audit Trail

```
Attendance Workflow (`DashboardPage` & `/attendance`)
  ├── Select Programme -> Batch -> Section -> Date
  ├── Check Working Day (`GET /api/v1/attendance/hours-status`)
  │     ├── Rejects future dates and dates before active semester start
  │     └── Checks `Holiday`, `NonWorkingDay`, and `DayOrderAllocation.isWorking === false`
  │           └── Non-Working Day -> Returns `isNonWorkingDay: true` & reason; blocks normal attendance entry
  ├── Display Hour Cards (with Day Order 1..6) -> Select Hour (`GET /api/v1/attendance/session-students`)
  │     ├── Lists enrolled students (`ACTIVE` and `LONG_ABSENT`) for that exact Programme/Batch/Section
  │     └── Overlays active ML/OD badges and Long Absent indicators
  ├── Mark / Modify Present or Absent
  └── Save (`POST /api/v1/attendance/save`)
        ├── Runs inside `prisma.$transaction(...)` (`AttendanceRepository.saveOrUpdateAttendance`)
        ├── Re-validates working day, active semester, and student section membership
        └── Records `AttendanceHeader`, `AttendanceDetail`, and `AttendanceAudit` diff entries
```

**Attendance Correction Workflow** (`WORKFLOWS` module):
- Locked hours require a Correction Request (`POST /api/v1/workflows/corrections`), reviewed via `PATCH /api/v1/workflows/corrections/:id/review` (`APPROVE` / `REJECT`) inside a database transaction with audit logging.

---

## Workflow Stage 4: ML / OD Management, Long Absent & Attendance Reports

```
ML / OD Management (`/ml-od` -> `MLODPage`)
  ├── Student Lookup (`GET /api/v1/leaves/search-student`, blocked for Student role)
  ├── Date Range, Session (`FULL`, `FN`, `AN`), Day Count (integer or `0.5` for single-day FN/AN) & Remarks
  └── Overlap Conflict Guard (`409` on overlapping dates/sessions) -> `POST/PUT/DELETE /api/v1/leaves/mlod`

Long Absent Management (`/long-absent` -> `LongAbsentPage`)
  ├── Records extended absence remarks (`POST /api/v1/leaves/long-absent`)
  ├── Guards against future dates, students marked `PRESENT`, or active ML/OD overlaps
  └── Updates `Student.status = 'LONG_ABSENT'` and dispatches `NotificationService` alerts

Student Leave Applications (`/portal` -> `StudentPortalPage`)
  └── Student/Staff submits leave (`POST /api/v1/workflows/leaves/apply`) -> Approved via `PATCH /api/v1/workflows/leaves/:id/review` (auto-syncs `MLODEntry`)

Attendance Reports (`/reports` -> `ReportsPage`, `/scheduled-reports` -> `ScheduledReportsPage`)
  ├── Daily (`GET /api/v1/reports/daily`) — integrates hourly attendance + FN/AN/FULL ML/OD status
  ├── Monthly (`GET /api/v1/reports/monthly`) — working days, attended days, percentage
  ├── Semester-wise (`GET /api/v1/reports/semester`)
  ├── Boost-Up Eligibility (`GET /api/v1/reports/boost-up`)
  └── Server-Generated PDF & Excel Downloads (`GET /api/v1/reports/export/:type/:format`, scoped to role/department)
```

---

## Workflow Stage 5: Boost-Up Eligibility, Principal Review, Notifications & Logout

```
Attendance Boost-Up Workflow (`/boost-up` -> `BoostUpApprovalPage`)
  ├── Uses seeded `Proforma` DB rules:
  │     ├── PROFORMA_A: 75% – 100% (Regular Eligible)
  │     ├── PROFORMA_B: 65% – 74.99% (Condonation Eligible)
  │     └── PROFORMA_C: 0% – 64.99% (Detained / Not Eligible by threshold unless Boost-Up requested)
  ├── Preview Shortage & Eligibility (`GET /api/v1/boost-up/preview/:studentId`)
  ├── Submit Condonation / Boost-Up Request (`POST /api/v1/boost-up/request`)
  └── Principal Review (`POST /api/v1/boost-up/:id/approve` or `/:id/reject`)
        ├── Requires `BOOST_UP:approve` permission
        ├── Records `approvedById`, timestamp, `AuditLog` (`previousStatus` -> `APPROVED` / `REJECTED`), and remarks
        └── Dispatches `NotificationService` alerts to requester and student

Notification Center & Messaging Hub
  ├── In-App Notifications (`GET /api/v1/notifications/inbox`), Preferences, Delivery Logs & Retries
  ├── Role-Based Internal Messaging (`/messages` -> `MessagingCenterPage`)
  │     ├── Real-time SSE (`GET /api/v1/messages/stream`), Inbox/Sent filtering, Threads & Replies
  │     └── Department Dropdown Announcements (`POST /api/v1/messages/announcements`) & Safe Attachments
  └── Clean Session Logout (`POST /api/v1/auth/logout`) revokes refresh session and clears cache
```

