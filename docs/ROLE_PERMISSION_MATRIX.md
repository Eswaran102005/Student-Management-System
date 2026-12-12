# ROLE_PERMISSION_MATRIX.md — Roles, Modules & Enforcement Matrix

This matrix reflects the seeded RBAC rules in `backend/prisma/seed.ts`, runtime permission middleware (`backend/src/middlewares/rbac.ts`), ownership/department scoping (`backend/src/middlewares/scopeAuth.ts`), and navigation guards (`frontend/src/components/layout/Sidebar.tsx`, `frontend/src/App.tsx`).

---

## 1. System Roles Overview

| Role | Status | Primary Purpose | Default Landing Route | Scope Boundary |
| :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | Supported (runtime override & role guards) | Highest system authority; manages `Admin`/`Super Admin` accounts & full RBAC | `/` | Unscoped institution-wide; protected from non-Super Admin edits |
| **Admin** | Seeded (`isSystem: true`) | System administration, masters, calendar, bulk ops, user rights, security oversight | `/` | Institution-wide; cannot invite/modify `Admin` or `Super Admin` unless Super Admin |
| **Principal** | Seeded (`isSystem: true`) | Institutional academic head; monitors analytics/reports, reviews Boost-Up & workflows | `/` | Institution-wide read & approval authority; read-only or restricted delete on masters |
| **HOD** | Schema/Runtime supported (`scopeAuth.ts`) | Department head; monitors department attendance, reports, staff/student operations | `/` | Department-isolated via `User.department` & `enforceDepartmentScope` |
| **Faculty** | Schema/Runtime supported (`scopeAuth.ts`) | Teaching staff / subject faculty; marks attendance, submits corrections | `/` | Class/department-scoped per assigned permissions & `scopeAuth.ts` |
| **Staff** | Seeded (`isSystem: true`) | Class in-charge / administrative staff; attendance, ML/OD, long absent, boost-up requests | `/` | Class/section & department-scoped; no delete or approval rights by default |
| **Student** | Seeded (`isSystem: true`) | Student / parent portal user; personal attendance, calendar, leave apply, messaging | `/portal` | Strict ownership isolation (`enforceStudentOwnership`) |

---

## 2. Seeded Module Permission Matrix (18 Modules)

Actions: **V** = View (`canView`), **C** = Create (`canCreate`), **E** = Edit (`canEdit`), **D** = Delete (`canDelete`), **X** = Export (`canExport`), **A** = Approve (`canApprove`).
*Note: `Super Admin` is granted full access dynamically in `requirePermission` / `hasPermission`; custom roles (`HOD`, `Faculty`, etc.) receive configurable per-module rows managed in `/user-rights`.*

| # | Module Code | Module Name | Admin | Principal | Staff | Student |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `DASHBOARD` | Dashboard | V C E D X A | V C E X | V C E X | V |
| 2 | `ATTENDANCE` | Attendance Marking | V C E D X A | — | V C E X | — |
| 3 | `ML_OD` | ML / OD | V C E D X A | — | V C E X | — |
| 4 | `LONG_ABSENT` | Long Absent | V C E D X A | — | V C E X | — |
| 5 | `REPORTS` | Reports | V C E D X A | V C E X | V C E X | — |
| 6 | `BOOST_UP` | Boost Up Approval | V C E D X A | V C E X A | V C E X | — |
| 7 | `STUDENT_REGISTRATION` | Student Registration | V C E D X A | — | V C E X | — |
| 8 | `CALENDAR` | Calendar Module | V C E D X A | — | — | — |
| 9 | `MASTERS` | Master Screens | V C E D X A | — | — | — |
| 10 | `USER_RIGHTS` | User Rights | V C E D X A | — | — | — |
| 11 | `ANALYTICS` | Smart Analytics | V C E D X A | V C E X | — | — |
| 12 | `NOTIFICATIONS` | Notification Center | V C E D X A | V C E X | V C E X | V |
| 13 | `WORKFLOWS` | Workflow Approvals | V C E D X A | V C E X A | — | — |
| 14 | `BULK_OPERATIONS` | Bulk Operations | V C E D X A | — | — | — |
| 15 | `STUDENT_PORTAL` | Student Portal | V C E D X A | — | — | V C |
| 16 | `AUDIT_LOGS` | Audit Logs | V C E D X A | V C E X | — | — |
| 17 | `FEATURE_SETTINGS` | Feature Settings | V C E D X A | — | — | — |
| 18 | `MESSAGING` | Messaging Hub | V C E D X A | — | V C E X | V C |

---

## 3. Route-Level Authorization & Ownership Enforcement

- **RBAC Middleware (`requirePermission(moduleCode, action)`)**: Enforces module + action against Redis-cached (`user:perm:<userId>`) and database `Permission` rows. Boost-Up approval/rejection (`POST /api/v1/boost-up/:id/approve`, `/:id/reject`) enforces `BOOST_UP:approve` so Staff cannot self-approve requests.
- **Role Whitelist (`requireRoles(...)`)**:
  - `GET /api/v1/health/system-health`: `Super Admin`, `Admin`, `Principal`
  - `/api/v1/admin/users/*`: `Super Admin`, `Admin`, `Principal`
  - `GET /api/v1/admin/sessions`: `Super Admin`, `Admin`, `Principal`
  - `DELETE /api/v1/admin/sessions/:id` & `POST /api/v1/admin/security/users/:userId/action`: `Super Admin`, `Admin`
  - `GET /api/v1/admin/security/metrics`: `Super Admin`, `Admin`, `Principal`, `Management`
- **Student Ownership (`resolveUserScope`, `enforceStudentOwnership`)**:
  - Resolves logged-in student profile by `parentEmail` first, then `applicationId` / `registerNo` / `contactNo`.
  - Applied on `GET /api/v1/workflows/portal/me`, `GET /api/v1/workflows/portal/:studentId`, `POST /api/v1/workflows/leaves/apply`, `GET /api/v1/analytics/student-360/:id`, and `GET /api/v1/analytics/student-360/:id/certificate`.
  - Prevents students from viewing other students' portals, downloading others' certificates, or accessing `/api/v1/leaves/search-student`.
- **Department Scope (`enforceDepartmentScope`)**:
  - Applied across `/api/v1/reports/*` and `/api/v1/messaging/*` recipient discovery (`getAuthorizedRecipients`) so department-scoped accounts cannot query outside their department.
- **Account Provisioning & Escalation Policy**:
  - Public registration is strictly restricted to Students via verified email OTP + Admin approval (`/student/register/*`).
  - Only `Super Admin` may create, invite, suspend, or alter `Admin` or `Super Admin` accounts (`rbac.controller.ts`, `userManagement.controller.ts`, `staffInvitation.controller.ts`, `securityAudit.controller.ts`).

