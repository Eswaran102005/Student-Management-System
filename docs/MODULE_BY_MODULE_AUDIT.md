# MODULE_BY_MODULE_AUDIT.md — Complete Module Inventory & Status

| # | Module | Frontend Consumer(s) | Backend Route & Controller | DB Models (Prisma) | Status |
| :-: | :--- | :--- | :--- | :--- | :---: |
| 1 | **Auth & Sessions** | `LoginPage`, `ForgotPasswordPage`, `ResetPasswordPage`, `ChangePasswordModal`, `SessionManagementPage` | `auth.routes.ts` / `auth.controller.ts`, `registration.routes.ts` / `session.controller.ts` | `User`, `UserSession`, `PasswordResetToken`, `LoginHistory` | **FIXED** |
| 2 | **Student Self-Registration** | `StudentSelfRegistrationPage`, `AdminSecurityDashboardPage` | `registration.routes.ts`, `adminSecurity.routes.ts` / `studentRegistration.controller.ts` | `EmailVerificationOtp`, `StudentSelfRegistration`, `Student`, `User` | **FIXED** |
| 3 | **Staff Invitations & Onboarding** | `StaffInvitationAcceptancePage`, `AdminSecurityDashboardPage`, `AdminOnboardingChecklistPage` | `registration.routes.ts`, `adminSecurity.routes.ts` / `staffInvitation.controller.ts` | `StaffInvitation`, `User`, `AuditLog` | **FIXED** |
| 4 | **User Management & RBAC** | `UserManagementPage`, `UserRightsPage` | `userManagement.routes.ts`, `rbac.routes.ts` | `User`, `Role`, `Module`, `Permission` | **FIXED** |
| 5 | **Academic Masters** | `MastersPage` | `master.routes.ts` / `master.controller.ts` + `MasterRepository.ts` | `AcademicYear`, `Programme`, `Batch`, `Semester`, `Section`, `Proforma` | **FIXED** |
| 6 | **Student Registration & Bulk Ops** | `StudentRegistrationPage`, `BulkImportWizardPage` | `student.routes.ts`, `bulk.routes.ts` | `Student`, `User` | **FIXED** |
| 7 | **Calendar & Day Order** | `CalendarPage` | `calendar.routes.ts` / `calendar.controller.ts` | `Holiday`, `CalendarLevel`, `HourMapping`, `Activity`, `SubActivity`, `NonWorkingDay`, `WorkingDaySplit`, `CourseCalendarConfig`, `DayOrderAllocation` | **FIXED** |
| 8 | **Attendance Marking** | `DashboardPage` | `attendance.routes.ts` / `attendance.controller.ts` + `AttendanceRepository.ts` | `AttendanceHeader`, `AttendanceDetail`, `AttendanceAudit` | **FIXED** |
| 9 | **ML / OD Management** | `MLODPage` | `leaves.routes.ts` / `leaves.controller.ts` | `MLODEntry` | **FIXED** |
| 10 | **Long Absent** | `LongAbsentPage` | `leaves.routes.ts` / `leaves.controller.ts` | `LongAbsent`, `Student` | **FIXED** |
| 11 | **Attendance Reports & Exports** | `ReportsPage`, `ScheduledReportsPage` | `reports.routes.ts`, `scheduler.routes.ts`, `export.service.ts` | `AttendanceHeader`, `AttendanceDetail`, `MLODEntry`, `ScheduledReport` | **FIXED** |
| 12 | **Boost-Up Approval** | `BoostUpApprovalPage` | `boostup.routes.ts` / `boostup.controller.ts` | `BoostUpRequest`, `Proforma`, `AuditLog` | **FIXED** |
| 13 | **Workflows, Substitutes & Portal** | `WorkflowApprovalsPage`, `SubstituteAssignmentPage`, `StudentPortalPage` | `workflows.routes.ts` / `workflows.controller.ts` | `CorrectionRequest`, `SubstituteAssignment`, `LeaveRequest`, `Student` | **FIXED** |
| 14 | **Analytics & Student 360** | `AnalyticsDashboardPage`, `AtRiskStudentsPage`, `StudentProfile360Page` | `analytics.routes.ts` / `analytics.controller.ts` | `Student`, `StudentNote`, `AttendanceHeader`, `AttendanceDetail` | **FIXED** |
| 15 | **Notification Center** | `NotificationPanel`, `NotificationTemplatesPage` | `notifications.routes.ts` / `notification.service.ts` | `InAppNotification`, `NotificationTemplate`, `NotificationLog`, `NotificationPreference` | **PASS** |
| 16 | **Messaging Hub** | `MessagingCenterPage`, `useRealtimeMessages` | `messaging.routes.ts` / `messaging.controller.ts` + `messaging.service.ts` | `InternalMessage`, `MessageRecipient`, `MessageAttachment` | **FIXED** |
| 17 | **System Health & Feature Settings** | `SystemHealthDashboardPage`, `FeatureSettingsPage` | `health.routes.ts`, `settings.routes.ts` | `FeatureSetting` | **FIXED** |
| 18 | **Legacy Mongoose Models** | None (`0` imports) | Unused `backend/src/models/*.ts`; connection managed by `database.ts` | Duplicate Mongoose schemas | **RISK** |

