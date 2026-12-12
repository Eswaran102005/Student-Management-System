# MODULE_FUNCTIONALITY_AUDIT.md — Inventory & Audit of All Modules

Every discovered module and submodule in EduAttend was audited across frontend UI (`frontend/src/pages/**`), backend APIs (`backend/src/routes/**`, `backend/src/controllers/**`), and Prisma database persistence (`backend/prisma/schema.prisma`).

---

## Summary Status Table

| Module | Submodules / Pages | Backend APIs | DB Models | Status | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication & Security** | Login, MFA Login, Forgot/Reset Password, Change Password, Session Management (`SessionManagementPage`) | `auth.routes.ts`, `registration.routes.ts` (`/sessions*`) | `User`, `UserSession`, `PasswordResetToken`, `LoginHistory`, `AuditLog` | **PASS** | Unique refresh `jti`, Argon2id hashing, MFA rate-limit/lockout |
| **Student Self-Registration** | `StudentSelfRegistrationPage`, Admin Pending Review (`AdminSecurityDashboardPage`) | `registration.routes.ts` (`/student/register/*`), `adminSecurity.routes.ts` | `EmailVerificationOtp`, `StudentSelfRegistration`, `Student`, `User` | **PASS** | 30s real SMTP OTP, 5 attempts, single-use ticket, cascading check, Admin provisioning |
| **Staff Invitation & Onboarding** | `StaffInvitationAcceptancePage`, `AdminSecurityDashboardPage`, `AdminOnboardingChecklistPage` | `registration.routes.ts` (`/invitation/*`), `adminSecurity.routes.ts` | `StaffInvitation`, `User`, `AuditLog` | **PASS** | Non-Super Admin blocked from inviting Admin/Super Admin |
| **User Management & RBAC** | `UserManagementPage`, `UserRightsPage` | `userManagement.routes.ts`, `rbac.routes.ts` | `User`, `Role`, `Module`, `Permission` | **PASS** | Cache invalidation on role/user edits, `+ Add Module` wired |
| **Academic Masters** | `MastersPage` (Academic Years, Programmes, Batches, Semesters, Sections) | `master.routes.ts` | `AcademicYear`, `Programme`, `Batch`, `Semester`, `Section`, `Proforma` | **PASS** | Create, Edit, Search, Filter, Activate/Deactivate, active/date validation |
| **Student Onboarding & Bulk Ops** | `StudentRegistrationPage`, `BulkImportWizardPage` | `student.routes.ts`, `bulk.routes.ts` | `Student`, `User` | **PASS** | Cascading DB dropdowns, atomic CSV import (`$transaction`), blob template download, promotion |
| **Calendar Module** | `CalendarPage` (Holidays, Levels, Hours, Activities, Non-Working Days, Day Orders, Course Configs) | `calendar.routes.ts` | `Holiday`, `CalendarLevel`, `HourMapping`, `Activity`, `SubActivity`, `NonWorkingDay`, `WorkingDaySplit`, `CourseCalendarConfig`, `DayOrderAllocation` | **PASS** | `GET /day-orders` added, Month Grid synced, timezone-safe holiday/non-working matching |
| **Attendance Marking** | `DashboardPage` hourly attendance sheet + edit/audit | `attendance.routes.ts` | `AttendanceHeader`, `AttendanceDetail`, `AttendanceAudit` | **PASS** | Working-day guard, active semester check, section membership check, transactional save & audit |
| **ML / OD Management** | `MLODPage` | `leaves.routes.ts` (`/mlod*`, `/search-student`) | `MLODEntry` | **PASS** | `0.5` day FN/AN rules, date/session overlap `409`, edit & delete wired, Student role blocked on search |
| **Long Absent** | `LongAbsentPage` | `leaves.routes.ts` (`/long-absent*`) | `LongAbsent`, `Student` | **PASS** | Blocks future dates, present students, or ML/OD conflicts; updates `Student.status` & notifies |
| **Attendance Reports** | `ReportsPage` (Daily, Monthly, Semester, Boost-Up) + `export.service.ts` | `reports.routes.ts` | `AttendanceHeader`, `AttendanceDetail`, `MLODEntry`, `BoostUpRequest`, `Proforma` | **PASS** | Aligned flat + DTO payloads, department scoping, PDF & Excel (`>26` cols fixed) |
| **Boost-Up Approval** | `BoostUpApprovalPage` | `boostup.routes.ts` | `BoostUpRequest`, `Proforma`, `AuditLog` | **PASS** | `BOOST_UP:approve` enforced, Proforma A/B/C rules, `AuditLog` + notifications on approve/reject |
| **Workflow Approvals & Substitutes** | `WorkflowApprovalsPage`, `SubstituteAssignmentPage` | `workflows.routes.ts` | `CorrectionRequest`, `SubstituteAssignment`, `LeaveRequest` | **PASS** | Conflict detection on substitute slots, transactional correction/leave approval |
| **Student Portal & Profile 360** | `StudentPortalPage`, `StudentProfile360Page` | `workflows.routes.ts` (`/portal/*`), `analytics.routes.ts` (`/student-360/*`) | `Student`, `StudentNote`, `LeaveRequest`, `AttendanceDetail` | **PASS** | Strict `enforceStudentOwnership`, leave application form fixed, PDF certificate export |
| **Smart Analytics & At-Risk** | `AnalyticsDashboardPage`, `AtRiskStudentsPage` | `analytics.routes.ts` | `AttendanceHeader`, `AttendanceDetail`, `Student` | **PASS** | Synthetic KPI/trend/heatmap fallbacks removed; honest DB-computed metrics |
| **Scheduled Reports** | `ScheduledReportsPage` | `scheduler.routes.ts` | `ScheduledReport` | **PASS** | `run-now` uses real `NotificationService.dispatch` delivery metrics |
| **Notification Center** | `NotificationPanel`, `NotificationTemplatesPage` | `notifications.routes.ts` | `InAppNotification`, `NotificationTemplate`, `NotificationLog`, `NotificationPreference` | **PASS** | Idempotency keys, mandatory security alerts protected, inbox & template controls |
| **Messaging Hub** | `MessagingCenterPage`, `useRealtimeMessages` | `messaging.routes.ts` | `InternalMessage`, `MessageRecipient`, `MessageAttachment` | **PASS** | SSE real-time stream, filter tabs, reply threads, department dropdown announcements, MIME/size checks |
| **System Health & Settings** | `SystemHealthDashboardPage`, `FeatureSettingsPage` | `health.routes.ts`, `settings.routes.ts` | `FeatureSetting` | **PASS** | Protected `/system-health`, real `os.loadavg()` telemetry, persistent feature toggles |

---

## Remaining / External Environment Notes
- Live SMTP delivery during production runs depends on valid external SMTP credentials (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) configured in deployment environment variables. Automated tests mock or intercept transporter dispatch where needed and verify rollback on SMTP failure.

