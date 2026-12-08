# EduAttend – MFA & Session Security Architecture

## 1. Multi-Factor Authentication (MFA) Policy Matrix

EduAttend enforces a role-differentiated authentication policy to protect high-impact administrative, academic, and financial operations.

| Institutional Role | MFA Policy | Recovery Options | Primary Channels |
|---|---|---|---|
| **Super Admin** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Admin** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Principal** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Management** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **HOD** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Faculty / Staff** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Exam Cell** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Accountant** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Class Advisor** | **MANDATORY** | 8 Hashed One-Time Backup Codes | TOTP Authenticator App |
| **Student** | **OPTIONAL** (Self-Enrollable) | Email Security Reset | TOTP Authenticator App |
| **Parent** | **OPTIONAL** (Self-Enrollable) | Email Security Reset | TOTP Authenticator App |

---

## 2. TOTP Authenticator Architecture (RFC 6238)

- **Standard**: RFC 6238 Time-Based One-Time Password algorithm.
- **Time Step**: 30 seconds with ±1 window skew tolerance.
- **Secret Encryption**: MFA secrets are encrypted with **AES-256-GCM** using `APP_SECRET` before persisting into `User.twoFactorSecret`. Plaintext secrets never reside on disk.
- **QR Code Generation**: Rendered dynamically using high-contrast branding (`#800021` Apex Burgundy over pure white):
  ```typescript
  const otpauthUrl = generateURI({
    issuer: 'EduAttend University Portal',
    label: userEmail,
    secret,
  });
  ```

---

## 3. Active Session Management & Device Fingerprinting

EduAttend captures rich hardware and browser telemetry on every authenticated request, populating `UserSession` records to provide zero-trust session visibility.

```
       [Client Browser]
              │
              ├─ HTTP Header: User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)...
              ├─ HTTP Header: X-Forwarded-For: 203.0.113.195
              ▼
   ┌────────────────────────────────────────────────────────┐
   │                  Device Parser Engine                  │
   ├────────────────────────────────────────────────────────┤
   │  - Browser: Chrome, Firefox, Safari, Edge, Mobile Web  │
   │  - OS: macOS, Windows, Linux, Android, iOS             │
   │  - Device Form: Desktop, Mobile, Tablet                │
   │  - IP Address: Sanitized IPv4/IPv6                     │
   └────────────────────────────────────────────────────────┘
              │
              ▼
    [Persisted in UserSession]
```

### 3.1 Session Endpoints

#### `GET /api/v1/auth/sessions`
Returns all active devices where the user is currently signed in.
- Highlights `isCurrent: true` for the calling device.
- Returns device name, browser, operating system, IP address, and last active timestamp.

#### `DELETE /api/v1/auth/sessions/:id`
Terminates a specific remote device session. The associated refresh token is immediately revoked in Redis and the database.

#### `DELETE /api/v1/auth/sessions/other`
Revokes all active sessions **except** the current calling device. Critical for instant containment after a credential compromise.

---

## 4. Enterprise Account Lockout Policy

To defeat brute-force and credential stuffing attacks against student and faculty accounts:
1. **Failure Counter**: Consecutive failed login attempts are tracked in Redis (`login_attempts:<email>`).
2. **Lockout Threshold**: 5 consecutive failed attempts trigger an automated account lockout.
3. **Lockout Duration**: 15 minutes. During this period, all login attempts are rejected immediately with HTTP 429 without performing password verification.
4. **Security Notice**: An immediate security alert email is dispatched to the account owner with the origin IP and timestamp.

