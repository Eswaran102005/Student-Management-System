# API_INTEGRATION_AUDIT.md — Route-to-Frontend Contract Matrix

All routes are mounted under `/api/v1` (and `/api` compatibility prefix) in `backend/src/app.ts` behind `generalApiLimiter`, `securityHeaders`, `corsOptions`, `noSqlSanitizer`, and `errorHandler`.

| Route Prefix | Route File | Auth & RBAC Guard | Frontend Consumer(s) | Automated Test Coverage | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `/auth` | `auth.routes.ts` | `authLimiter` on login/MFA/forgot/reset/refresh; `authenticateToken` on `/me`, `/change-password`, `/mfa/*` | `AuthContext`, `LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `ChangePasswordModal` | `auth_rbac.test.ts`, `comprehensive_audit_regression.test.ts` | **FIXED** |
| `/auth/student/register/*`, `/auth/invitation/*`, `/auth/sessions*` | `registration.routes.ts` | `authLimiter` on OTP/MFA endpoints; `authenticateToken` on `/sessions*` | `StudentSelfRegistrationPage`, `StaffInvitationAcceptancePage`, `SessionManagementPage` | `notifications_security_registration.test.ts` (29 tests) | **FIXED** |
| `/rbac` | `rbac.routes.ts` | `authenticateToken` + `USER_RIGHTS` (`view`/`create`/`edit`) | `UserRightsPage` | `auth_rbac.test.ts` | **FIXED** |
| `/admin/users` | `userManagement.routes.ts` | `authenticateToken` + `requireRoles('Principal', 'Admin', 'Super Admin')` | `UserManagementPage` | `user_management_rbac.test.ts` (23 tests) | **FIXED** |
| `/admin` | `adminSecurity.routes.ts` | `authenticateToken` + `STUDENT_REGISTRATION`, `USER_RIGHTS`, `AUDIT_LOGS`, `requireRoles` | `AdminSecurityDashboardPage` | `notifications_security_registration.test.ts` | **FIXED** |
| `/masters` | `master.routes.ts` | Public `/cascade`, `/cascading`, `/departments`; `MASTERS` on CRUD | `MastersPage`, `StudentRegistrationPage`, `StudentSelfRegistrationPage` | `masters.test.ts`, `cascading_provisioning.test.ts` | **FIXED** |
| `/students`, `/bulk` | `student.routes.ts`, `bulk.routes.ts` | `authenticateToken` + `STUDENT_REGISTRATION` / `CALENDAR` | `StudentRegistrationPage`, `BulkImportWizardPage` | `students.test.ts`, `bulk_operations.test.ts` | **FIXED** |
| `/calendar` | `calendar.routes.ts` | `authenticateToken` + `CALENDAR` (`view`/`create`) | `CalendarPage` | `calendar.test.ts` | **FIXED** |
| `/attendance` | `attendance.routes.ts` | `authenticateToken` + `DASHBOARD:view` / `ATTENDANCE` | `DashboardPage` | `attendance.test.ts`, `e2e_workflow.test.ts` | **FIXED** |
| `/leaves` | `leaves.routes.ts` | `authenticateToken` + Student block on `/search-student`; `ML_OD`, `LONG_ABSENT` | `MLODPage`, `LongAbsentPage` | `leaves.test.ts`, `comprehensive_audit_regression.test.ts` | **FIXED** |
| `/reports`, `/scheduler` | `reports.routes.ts`, `scheduler.routes.ts` | `resolveUserScope`, `enforceDepartmentScope`, `REPORTS`, `BOOST_UP:view` | `ReportsPage`, `ScheduledReportsPage` | `reports.test.ts`, `notifications_scheduler.test.ts` | **FIXED** |
| `/boost-up` | `boostup.routes.ts` | `BOOST_UP` (`view`/`create`/`approve`/`delete`) | `BoostUpApprovalPage` | `boostup.test.ts`, `comprehensive_audit_regression.test.ts` | **FIXED** |
| `/workflows` | `workflows.routes.ts` | `WORKFLOWS`, `ATTENDANCE:view` (`/substitutes`), `enforceStudentOwnership` | `WorkflowApprovalsPage`, `SubstituteAssignmentPage`, `StudentPortalPage` | `workflows_portal.test.ts` (10 tests) | **FIXED** |
| `/analytics` | `analytics.routes.ts` | `ANALYTICS:view`, `resolveUserScope + enforceStudentOwnership` (`/student-360/*`) | `AnalyticsDashboardPage`, `AtRiskStudentsPage`, `StudentProfile360Page` | `analytics.test.ts`, `comprehensive_audit_regression.test.ts` | **FIXED** |
| `/notifications`, `/messages` | `notifications.routes.ts`, `messaging.routes.ts` | `authenticateToken`, ownership & department scoping | `NotificationPanel`, `NotificationTemplatesPage`, `MessagingCenterPage` | `notifications_security_registration.test.ts`, `messaging_rbac.test.ts` | **FIXED** |
| `/health`, `/settings` | `health.routes.ts`, `settings.routes.ts` | `requireRoles('Super Admin','Admin','Principal')` on `/system-health`; `FEATURE_SETTINGS` | `SystemHealthDashboardPage`, `FeatureSettingsPage` | `comprehensive_audit_regression.test.ts` | **FIXED** |

