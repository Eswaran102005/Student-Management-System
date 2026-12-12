# API_ENDPOINT_AUDIT.md — Backend Route & Authorization Inventory

Base prefixes mounted in `backend/src/app.ts`: `/api/v1/...` (with backward-compatible `/api/...` mount where configured) plus `/health`. All `/api` routes pass through `generalApiLimiter`, `securityHeaders`, `corsOptions`, `noSqlSanitizer`, and `errorHandler`.

---

## 1. Authentication, Registration & Sessions
- **`auth.routes.ts` (`/api/v1/auth`)**:
  - Public (rate-limited with `authLimiter`): `POST /login`, `POST /mfa/verify-login`, `POST /forgot-password`, `POST /reset-password`, `POST /refresh`, `POST /logout`
  - Authenticated: `POST /change-password`, `GET /me`, `POST /mfa/setup`, `POST /mfa/verify`, `POST /mfa/disable`
- **`registration.routes.ts` (`/api/v1/auth`)**:
  - Public Student OTP Registration: `POST /student/register/send-otp` (`authLimiter`), `POST /student/register/verify-otp` (`authLimiter`), `POST /student/register/submit`
  - Public Staff Invitation Acceptance: `GET /invitation/validate`, `POST /invitation/send-otp` (`authLimiter`), `POST /invitation/verify-otp` (`authLimiter`), `POST /invitation/mfa-setup` (`authLimiter`), `POST /invitation/complete-profile`
  - Authenticated Session Self-Service: `GET /sessions`, `DELETE /sessions/other`, `DELETE /sessions/:id`

## 2. RBAC, Users & Security Administration
- **`rbac.routes.ts` (`/api/v1/rbac`, `USER_RIGHTS`)**: `GET/POST/PUT /modules`, `GET/POST /roles`, `GET/PUT /permissions/:roleId`, `GET/POST/PUT /users`
- **`userManagement.routes.ts` (`/api/v1/admin/users`, Roles: `Principal`, `Admin`, `Super Admin`)**: `GET /`, `POST /invite`, `PATCH /:id/status`, `PATCH /:id`, `POST /:id/resend-invitation`, `POST /:id/reset-password`, `DELETE /:id`
- **`adminSecurity.routes.ts` (`/api/v1/admin`)**:
  - Pending Student Approvals: `GET /students/registrations/pending` (`STUDENT_REGISTRATION:view`), `POST /students/registrations/:id/review` (`STUDENT_REGISTRATION:approve`)
  - Staff Invitations: `POST /invitations` (`USER_RIGHTS:create`), `GET /invitations` (`USER_RIGHTS:view`), `POST /invitations/:id/revoke` & `DELETE /invitations/:id` (`USER_RIGHTS:delete`)
  - Sessions & Security: `GET /sessions` (`Super Admin|Admin|Principal`), `DELETE /sessions/:id` (`Super Admin|Admin`), `GET /security/metrics` (`Super Admin|Admin|Principal|Management`), `GET /security/audit-logs` (`AUDIT_LOGS:view`), `POST /security/users/:userId/action` (`Super Admin|Admin`)

## 3. Academic Masters, Students, Bulk & Calendar
- **`master.routes.ts` (`/api/v1/masters`)**:
  - Pre-auth public lookup (cascading registration forms): `GET /cascade`, `GET /cascading`, `GET /departments`
  - Authenticated (`MASTERS` view/create/edit): `GET/POST/PUT /academic-years`, `/programmes`, `/batches`, `/semesters`, `/sections`
- **`student.routes.ts` (`/api/v1/students`, `STUDENT_REGISTRATION`)**: `GET /`, `GET /next-reg-no`, `GET /preview-reg-no`, `POST /`, `PUT /:id/status`, `PATCH /:id/status`
- **`bulk.routes.ts` (`/api/v1/bulk`)**: `GET /students/template`, `POST /students/preview`, `POST /students/confirm`, `GET /promote/preview`, `POST /promote/confirm`, `POST /holidays`
- **`calendar.routes.ts` (`/api/v1/calendar`)**: `GET /day-order`, and `CALENDAR`-guarded `GET/POST /holidays`, `/levels`, `/hours`, `/activities`, `/sub-activities` (POST), `/non-working-days`, `/working-day-splits`, `/course-configs`, `/day-orders` (GET), `/generate-day-orders` (POST)

## 4. Attendance, Leaves, Reports, Boost-Up & Workflows
- **`attendance.routes.ts` (`/api/v1/attendance`)**: `GET /hours-status` (`DASHBOARD:view`), `GET /session-students` (`ATTENDANCE:view`), `POST /save` (`ATTENDANCE:create`), `GET /audits/:headerId` (`ATTENDANCE:view`)
- **`leaves.routes.ts` (`/api/v1/leaves`)**: `GET /search-student` (blocks `Student`), `POST/PUT/DELETE /mlod` & `GET /mlod/student/:studentId` (`ML_OD`), `POST /long-absent` & `GET /long-absent/student/:studentId` (`LONG_ABSENT`)
- **`reports.routes.ts` (`/api/v1/reports`, `resolveUserScope + enforceDepartmentScope`)**: `GET /daily`, `GET /monthly`, `GET /semester`, `GET /boost-up` (`BOOST_UP:view`), `GET /export/:type/:format` (`REPORTS:export`)
- **`boostup.routes.ts` (`/api/v1/boost-up`)**: `GET /requests` (`view`), `GET /preview/:studentId` (`view`), `POST /request` (`create`), `POST /:id/approve` (`approve`), `POST /:id/reject` (`approve`), `DELETE /:id` (`delete`)
- **`workflows.routes.ts` (`/api/v1/workflows`)**:
  - Corrections: `POST /corrections` (`ATTENDANCE:create`), `GET /corrections` (`WORKFLOWS:view`), `PATCH /corrections/:id/review` (`WORKFLOWS:approve`)
  - Substitutes: `POST /substitutes` (`MASTERS:create`), `GET /substitutes` (`ATTENDANCE:view`), `DELETE /substitutes/:id` (`MASTERS:delete`)
  - Portal & Student Leaves: `POST /leaves/apply` (`enforceStudentOwnership`), `GET /leaves/inbox` (`ML_OD:view`), `PATCH /leaves/:id/review` (`ML_OD:approve`), `GET /portal/me` (`resolveUserScope`), `GET /portal/:studentId` (`enforceStudentOwnership`)
- **`analytics.routes.ts` (`/api/v1/analytics`)**: `GET /kpis`, `/trend`, `/heatmap`, `/insights`, `/at-risk` (`ANALYTICS:view`), `GET /calculator` (authenticated), `GET /student-360/:id`, `/student-360/:id/certificate` (`resolveUserScope + enforceStudentOwnership`)

## 5. Notifications, Messaging, Scheduler, Settings & Health
- **`notifications.routes.ts` (`/api/v1/notifications`)**: Self-service `GET /inbox`, `/inbox/unread-count`, `PATCH /inbox/:id/read`, `POST /inbox/read-all`, `DELETE /inbox/clear-read`, `DELETE /inbox/:id`, `GET/PUT /preferences`; Admin/Staff `NOTIFICATIONS` routes: `GET /stats`, `GET/PUT /templates`, `GET /logs`, `POST /logs/:id/retry`
- **`messaging.routes.ts` (`/api/v1/messages`)**: `GET /recipients`, `/authorized-recipients`, `GET /stream` (SSE), `GET /unread-count`, `GET /inbox`, `GET /sent`, `POST /send`, `POST /announcements`, `POST /:id/reply`, `POST /attachments/upload`, `GET /attachments/:id/download`, `GET /:id`, `PATCH /:id/read|unread|archive`
- **`scheduler.routes.ts` (`/api/v1/scheduler`, `REPORTS`)**: `GET /`, `POST /`, `DELETE /:id`, `POST /:id/run-now`
- **`settings.routes.ts` (`/api/v1/settings`, `FEATURE_SETTINGS`)**: `GET /features`, `PUT /features/:key`
- **`health.routes.ts` (`/api/v1/health` & `/health`)**: `GET /liveness`, `GET /readiness`, `GET /system-health` (`Super Admin|Admin|Principal`)

