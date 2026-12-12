# ROLE_WORKFLOW_VALIDATION.md — Role-by-Role Permission & Workflow Audit

Based on `backend/prisma/seed.ts`, `backend/src/middlewares/rbac.ts`, `backend/src/middlewares/scopeAuth.ts`, and automated RBAC/IDOR tests.

| Role | Permitted Operations Verified | Forbidden / Isolation Guards Verified | Status |
| :--- | :--- | :--- | :---: |
| **Super Admin** | Full access across all 18 modules; exclusive authority to create/invite/modify `Admin` and `Super Admin` accounts (`rbac.controller.ts`, `userManagement.controller.ts`, `staffInvitation.controller.ts`, `securityAudit.controller.ts`). | Self-modification/self-suspension blocked. | **PASS** |
| **Admin** | Full CRUD across `MASTERS`, `CALENDAR`, `USER_RIGHTS`, `BULK_OPERATIONS`, `STUDENT_REGISTRATION`, `FEATURE_SETTINGS`, `AUDIT_LOGS`, `MESSAGING`, `NOTIFICATIONS`, and user provisioning. | Blocked from creating/modifying `Admin`/`Super Admin` (`403`) or self-modifying (`403`). | **FIXED** |
| **Principal** | Views `DASHBOARD`, `REPORTS`, `ANALYTICS`, `AUDIT_LOGS`, `NOTIFICATIONS`, `/system-health`, `/admin/users`; holds `approve` permission on `BOOST_UP` and `WORKFLOWS`. | Blocked from deleting masters/boost-ups or creating/modifying `Admin`/`Super Admin`. | **PASS** |
| **HOD** | Department-isolated access (`User.department`) enforced by `resolveUserScope` & `enforceDepartmentScope` on reports and messaging recipient discovery. | Cannot access other departments' reports or recipients when scoped. | **PASS** |
| **Faculty / Staff** | Attendance (`ATTENDANCE`), `ML_OD`, `LONG_ABSENT`, `REPORTS`, `BOOST_UP` submission (`create`/`view`), `STUDENT_REGISTRATION`, `GET /workflows/substitutes` (`ATTENDANCE:view`), `NOTIFICATIONS`, `MESSAGING`. | Blocked (`403`) from `BOOST_UP:approve`, `USER_RIGHTS`, `MASTERS` mutations, and `Admin` routes. | **FIXED** |
| **Student** | Public OTP registration (`PENDING_APPROVAL` -> Admin approval), personal dashboard (`/portal` via `RoleHomeElement`), `GET /workflows/portal/me`, personal `/student-360/:id` & certificate, `POST /workflows/leaves/apply` (own `studentId`), `NOTIFICATIONS`, `MESSAGING`. | Blocked (`403`) from other students' `/portal/:id`, `/student-360/:id*`, `/leaves/apply`, `/leaves/search-student`, `/workflows/substitutes`, `/admin/invitations`, and privileged role assignment. | **FIXED** |

