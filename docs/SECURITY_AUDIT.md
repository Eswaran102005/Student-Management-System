# SECURITY_AUDIT.md — Application Security & Hardening Report

This audit reflects the security controls verified directly in source code (`backend/src/middlewares/**`, `backend/src/controllers/**`, `backend/src/services/**`, `frontend/src/services/api.ts`) and tested by the automated security regression suites.

---

## 1. Authentication, Password & Session Hardening
- **Password Hashing**: `rbac.controller.ts` switched from weaker legacy bcrypt paths to unified Argon2id `hashPassword` / `verifyPassword`; strong password validation requires minimum 8 characters with uppercase and numeric complexity. `changePassword` rejects reusing the current password (`oldPassword === newPassword`) and revokes active user sessions.
- **Refresh Token Rotation & Replay Defense**: `auth.controller.ts` stamps every issued refresh JWT (`login`, `verifyMfaLogin`, `refreshToken`) with a unique cryptographic `jti` (`crypto.randomBytes(16).toString('hex')`) so sub-second rotations never share identical tokens. `refreshToken` rejects revoked sessions (`session.isRevoked`), updates `lastActiveAt`, and deletes/replaces prior tokens cleanly. Frontend (`api.ts`) updates `eduattend_refresh_token` alongside `accessToken` under a single shared `refreshPromise` concurrency lock.
- **MFA Brute-Force Lockout & Replay Protection**: `verifyMfaLogin` tracks failed challenge attempts (locking for 15 minutes after 5 failed attempts) and enforces single-use `jti` challenge consumption.
- **Account State Enforcement**: `resetPassword` blocks `SUSPENDED` and `DEACTIVATED` accounts and invalidates cached permissions (`user:perm:<userId>`).
- **Email Enumeration Prevention**: `forgotPassword` returns a uniform generic response regardless of whether the email exists, and `ForgotPasswordPage.tsx` no longer renders or leaks `previewUrl` or Ethereal links.

## 2. Student Email OTP & Registration Integrity
- **Real SMTP & Hashed 6-Digit OTP (`otp.service.ts`, `studentRegistration.controller.ts`)**:
  - 6-digit OTPs are generated server-side, stored hashed, expire in **30 seconds**, are strictly **single-use**, and invalidate immediately once `attempts >= maxAttempts` (5 wrong attempts fixed off-by-one bug).
  - OTP values are never returned in API responses or displayed on the production registration UI.
  - Only `REJECTED` prior registration emails can restart onboarding via OTP; `APPROVED` and `PENDING_APPROVAL` duplicates are blocked.
  - Server-side `validateAcademicHierarchy` re-verifies Programme, Batch, and Section relationships on submission (`400` on tampering/mismatch).

## 3. Authorization, Privilege Escalation & Scope Isolation
- **Privilege Escalation Prevention**:
  - Non-`Super Admin` users cannot create, invite, promote, suspend, or modify `Admin` or `Super Admin` accounts across `rbac.controller.ts`, `staffInvitation.controller.ts`, `userManagement.controller.ts`, and `securityAudit.controller.ts`.
  - Self-role, self-status, and self-security-action modifications are explicitly blocked.
  - `user:perm:<userId>` Redis permission cache is invalidated immediately whenever roles, permissions, or account statuses change or upon logout.
- **Query Token Restriction (`auth.ts`)**: Passing JWT via `req.query.token` is restricted strictly to the SSE endpoint (`req.path.endsWith('/stream')`); all other API endpoints require the `Authorization: Bearer` header.
- **Student Ownership & Department Scoping (`scopeAuth.ts`)**:
  - Student profiles resolve by `parentEmail` first (matching login email) and then `applicationId`/`registerNo`/`contactNo`.
  - `enforceStudentOwnership` guards `/portal/:studentId`, `/leaves/apply`, `/student-360/:id`, and `/student-360/:id/certificate`.
  - `Student` role is blocked (`403`) on `/api/v1/leaves/search-student` and `/api/v1/workflows/substitutes`.
  - `enforceDepartmentScope` filters `/api/v1/reports/*` and `getAuthorizedRecipients` by the authenticated user's department.
- **Protected Operational Endpoints**: `/api/v1/health/system-health` now requires `authenticateToken` + `requireRoles('Super Admin', 'Admin', 'Principal')` and emits real `os.loadavg()` instead of mock metrics.
- **Attachment & Injection Defense (`app.ts`, `messaging.controller.ts`)**: Global `generalApiLimiter`, `authLimiter` (on `/login`, `/mfa/verify-login`, `/forgot-password`, `/reset-password`, `/refresh`, OTP/invite endpoints), Helmet security headers, `noSqlSanitizer`, and MIME allowlist + decoded size validation on messaging attachments.

## 4. Residual Security Notes
- Production deployments must set strong non-default `JWT_SECRET`, `JWT_REFRESH_SECRET`, MongoDB TLS credentials, and valid `SMTP_*` secrets in the environment (never commit `.env`).
- Browser-based dynamic penetration/XSS fuzzing was not run autonomously via DAST tooling; defenses rely on React escaping, Helmet CSP/headers, Zod validation, and backend API security tests.
