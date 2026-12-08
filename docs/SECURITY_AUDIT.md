# Comprehensive Application Security Audit
## EduAttend — Student Management & Attendance System
**Audit Date**: November 2026  
**Auditor**: Application Security Engineering  
**Standard**: OWASP Top 10 (2021) / OWASP ASVS 4.0 Level 2  
**Target Environment**: AWS ap-south-1 (Mumbai)  

---

## 1. Vulnerability Findings & Severity Matrix

| ID | Vulnerability Title | Category | Current Severity | Remediated in Phase |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Hardcoded Credentials & Fallback Secrets in Source Code | Broken Access Control / Secrets | **CRITICAL** | Phase 1 |
| **SEC-02** | Missing Root `.gitignore` Risking Secret Leakage | Security Misconfiguration | **CRITICAL** | Phase 0 / 1 |
| **SEC-03** | Long-Lived Access Tokens Without Token Rotation | Broken Authentication | **HIGH** | Phase 1 |
| **SEC-04** | Plaintext Password Reset Tokens in Database | Cryptographic Failures | **HIGH** | Phase 1 |
| **SEC-05** | Plaintext TOTP MFA Secrets at Rest | Cryptographic Failures | **HIGH** | Phase 1 |
| **SEC-06** | Missing MFA Challenge Verification on Login | Broken Authentication | **HIGH** | Phase 1 |
| **SEC-07** | Lack of Account Lockout on Consecutive Failed Logins | Broken Authentication | **HIGH** | Phase 1 |
| **SEC-08** | Missing Server-Side Session Revocation on Logout | Broken Authentication | **MEDIUM** | Phase 1 |
| **SEC-09** | Horizontal Privilege Escalation in Resource Operations | Broken Access Control | **CRITICAL** | Phase 2 |
| **SEC-10** | Missing Correlation IDs in Request Flow | Security Logging & Monitoring | **MEDIUM** | Phase 1 / 9 |
| **SEC-11** | Incomplete NoSQL Injection Sanitization | Injection | **MEDIUM** | Phase 1 |

---

## 2. In-Depth Vulnerability Analysis & Remediation Specifications

### SEC-01: Hardcoded Database Connection String & Fallback JWT Secrets
- **Location**: `backend/src/config/environment.ts` (lines 7, 9, 10)
- **Problem**:
  ```typescript
  databaseUrl: process.env.DATABASE_URL || 'mongodb+srv://eswaran102005:eswaran1002@cluster0.dmhigpg.mongodb.net/...',
  accessSecret: process.env.JWT_ACCESS_SECRET || 'eduattend_access_super_secret_key_2026_jwt',
  refreshSecret: process.env.JWT_REFRESH_SECRET || 'eduattend_refresh_super_secret_key_2026_jwt',
  ```
  If environment variables are missing or misconfigured in production, the application silently falls back to hardcoded strings and exposed database credentials.
- **Remediation**:
  - Implement a strict Zod environment validator schema.
  - Throw an explicit fatal error at boot if `DATABASE_URL`, `JWT_ACCESS_SECRET`, or `JWT_REFRESH_SECRET` is undefined or contains default/insecure values.
  - Ban fallback strings in production mode.

---

### SEC-02: Missing Root `.gitignore`
- **Location**: Repository root
- **Problem**: No `.gitignore` existed in the root workspace, exposing `.env`, `node_modules`, build artifacts, and sensitive files to accidental git staging and commits.
- **Remediation**:
  - Created `.gitignore` in repository root covering `.env*`, `*.pem`, `*.key`, build directories, and Terraform state.

---

### SEC-03: Long-Lived Access Tokens & Missing Refresh Token Rotation
- **Location**: `backend/src/config/environment.ts` (`JWT_ACCESS_EXPIRES_IN="1d"`), `backend/src/controllers/auth.controller.ts` (`refreshToken` handler)
- **Problem**:
  - Access tokens have a 24-hour lifetime. Compromised access tokens cannot be revoked until expiration.
  - Refresh tokens are re-used indefinitely without rotation. A compromised refresh token allows persistent unauthorized access.
- **Remediation**:
  - Shorten access token lifetime to **15 minutes**.
  - Implement **Refresh Token Rotation (RTR)**: Every time a refresh token is exchanged, a new refresh token is issued and the previous one is invalidated.
  - Implement **Reuse Detection**: If a revoked refresh token is presented, invalidate the entire family of sessions for that user immediately (indicating token theft).

---

### SEC-04: Plaintext Password Reset Tokens in Database
- **Location**: `backend/src/controllers/auth.controller.ts` (`forgotPassword` and `resetPassword`)
- **Problem**:
  ```typescript
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.passwordResetToken.create({ data: { userId, token, expiresAt } });
  ```
  Tokens are stored directly in plaintext in MongoDB. A read-only database compromise allows an attacker to reset any user's password.
- **Remediation**:
  - Generate a cryptographically secure random token (32 bytes hex).
  - Compute `hash = crypto.createHash('sha256').update(token).digest('hex')`.
  - Store ONLY the SHA-256 hash in the database.
  - Send the raw token to the user's verified email.
  - Upon reset, hash the incoming token and match against the stored hash.

---

### SEC-05: Plaintext TOTP MFA Secrets Stored at Rest
- **Location**: `backend/src/controllers/auth.controller.ts` (`setupMfa`)
- **Problem**:
  `twoFactorSecret` is saved as a raw string directly into the `User` collection. Database administrators or read access breaches expose the raw TOTP seed.
- **Remediation**:
  - Encrypt the TOTP secret using **AES-256-GCM** before saving to the database.
  - Decrypt the secret in memory only during TOTP token verification.
  - Encryption key derived from `MFA_ENCRYPTION_KEY` or KMS in production.

---

### SEC-06: Missing MFA Challenge Verification on Login
- **Location**: `backend/src/controllers/auth.controller.ts` (`login`)
- **Problem**:
  `login()` verifies email and password, then immediately issues full access tokens even if `user.twoFactorEnabled === true`.
- **Remediation**:
  - In `login()`, if `user.twoFactorEnabled` is true, do NOT issue access/refresh tokens.
  - Return `mfaRequired: true` with a short-lived temporary challenge token (5-minute expiry).
  - Provide a dedicated endpoint `POST /api/v1/auth/mfa/verify-login` that validates the 6-digit TOTP code and only then issues full access and refresh credentials.

---

### SEC-07: Lack of Account Lockout on Consecutive Failed Logins
- **Location**: `backend/src/controllers/auth.controller.ts` (`login`)
- **Problem**:
  An attacker can execute credential-stuffing or brute-force attacks against user passwords without account lockouts.
- **Remediation**:
  - Track consecutive failed login attempts in Valkey/Redis or the database.
  - After 5 consecutive failed attempts within 15 minutes, lock the account for 15 minutes.
  - Log security event with IP address, user agent, and timestamp.

---

### SEC-08: Horizontal Privilege Escalation in Resource Operations
- **Location**: `backend/src/controllers/attendance.controller.ts`, `backend/src/controllers/student.controller.ts`
- **Problem**:
  Any faculty member with `ATTENDANCE` permission can mark or view attendance for ANY section or programme in the college simply by passing different IDs in the request body/params.
- **Remediation**:
  - Implement Resource-Scoped Authorization middleware in Phase 2.
  - Enforce scope checks at the database query level (e.g. validating that staff is assigned to the section or has departmental authorization).

