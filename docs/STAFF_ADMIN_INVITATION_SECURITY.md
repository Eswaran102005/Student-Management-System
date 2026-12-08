# EduAttend – Staff & Admin Invitation Security Architecture

## 1. Zero Public Signup Security Principle

In enterprise academic systems, unrestricted public registration for privileged accounts introduces catastrophic attack vectors, including privilege escalation, administrative takeover, and credential stuffing.

**EduAttend implements a strict Zero Public Signup Policy for privileged roles:**
- Roles prohibited from self-registration:
  1. `Super Admin`
  2. `Admin`
  3. `Principal`
  4. `Management`
  5. `HOD`
  6. `Faculty`
  7. `Staff`
  8. `Exam Cell`
  9. `Accountant`
  10. `Class Advisor`
- Any user desiring a privileged account must receive an explicit, cryptographically signed invitation dispatched by an authorized institutional authority (`Super Admin` or `Admin`).

---

## 2. Invitation Lifecycle State Machine

```
[AUTHORIZED INVITATION CREATED]
           │
           ├─ Generate 64-char crypto token (crypto.randomBytes(32))
           ├─ Persist SHA-256 hash in DB (tokenHash)
           ├─ Lock Role, Department, Designation
           └─ Send Invitation Link to Official Email (72h expiry)
           │
           ▼
[STATUS: PENDING] ───(Admin Revokes or 72h expires)───> [STATUS: REVOKED / EXPIRED]
           │
           ▼ (Invitee clicks link)
[TOKEN VALIDATION] ➔ Public check returns masked email & locked role
           │
           ▼ (Invitee requests OTP)
[EMAIL OTP VERIFICATION] ➔ 6-digit OTP sent to official email
           │
           ▼ (Invitee completes profile)
[MANDATORY MFA ENROLLMENT] ➔ Authenticator App scan & TOTP verification
           │
           ▼ (Valid TOTP code entered)
[STATUS: ACCEPTED] ➔ Atomic User creation with locked role, MFA enabled & audited
```

---

## 3. Cryptographic Token Protection

1. **Token Generation**:
   A 256-bit cryptographically secure pseudo-random token is generated:
   ```typescript
   const rawToken = crypto.randomBytes(32).toString('hex'); // 64 hex characters
   ```
2. **Database Hashing**:
   The raw token is transmitted **ONLY** to the invitee via their official institutional email. The database stores strictly the SHA-256 digest:
   ```typescript
   const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
   ```
   If a database snapshot is compromised, attackers cannot reconstruct valid invitation acceptance tokens.
3. **Role & Department Immutability**:
   The role (`roleId`, `roleName`), `department`, and `designation` are locked at the time of creation. The acceptance payload does **not** accept role or privilege parameters from the user; the controller binds them exclusively to the invitation record.

---

## 4. Mandatory MFA Enrollment Gate

All privileged staff and administrators are **required** to enroll in Multi-Factor Authentication (MFA) using standard RFC 6238 TOTP (Google Authenticator, Microsoft Authenticator, 1Password) before their user record is activated.

```typescript
// Verification during profile completion
const isMfaValid = MfaService.verifyToken(data.mfaToken, data.mfaSecret);
if (!isMfaValid) {
  return res.status(400).json({
    success: false,
    message: 'Invalid 6-digit MFA code. Please ensure your Authenticator app is synchronized and try again.',
  });
}
```

The user's secret is encrypted using AES-256-GCM before database storage (`twoFactorSecret`), and `twoFactorEnabled` is set to `true`.

---

## 5. REST API Specification

### 5.1 Administrative Invitation Endpoints (RBAC: `USER_RIGHTS`)

#### `POST /api/v1/admin/invitations`
Dispatches a new staff or faculty invitation.
- **Request Body**:
```json
{
  "email": "dr.priya@eduattend.edu",
  "roleName": "Faculty",
  "department": "Computer Science & Engineering",
  "designation": "Associate Professor",
  "academicScope": "UG Programmes",
  "expiresInHours": 72
}
```
- **Response (HTTP 201)**:
```json
{
  "success": true,
  "message": "Invitation successfully dispatched to dr.priya@eduattend.edu",
  "data": {
    "invitationId": "f7842c10-...",
    "email": "dr.priya@eduattend.edu",
    "role": "Faculty",
    "expiresAt": "2026-11-19T14:30:00.000Z"
  }
}
```

#### `GET /api/v1/admin/invitations`
Lists all institutional invitations with status filtering (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`).

#### `DELETE /api/v1/admin/invitations/:id`
Immediately revokes an active invitation.

---

### 5.2 Public Acceptance Endpoints

#### `GET /api/v1/auth/invitation/validate?token=<token>`
Validates token validity, expiration, and returns masked email and role.
```json
{
  "success": true,
  "data": {
    "maskedEmail": "d***@eduattend.edu",
    "roleName": "Faculty",
    "department": "Computer Science & Engineering",
    "designation": "Associate Professor",
    "expiresAt": "2026-11-19T14:30:00.000Z"
  }
}
```

#### `POST /api/v1/auth/invitation/send-otp`
Dispatches a 6-digit email OTP to the invitation email.

#### `POST /api/v1/auth/invitation/verify-otp`
Verifies OTP and returns a single-use verification ticket.

#### `POST /api/v1/auth/invitation/complete-profile`
Completes setup, verifies TOTP code, hashes password via Argon2id, and provisions the active user account.
- **Payload**:
```json
{
  "token": "<rawToken>",
  "verificationTicket": "<ticket>",
  "fullName": "Dr. Priya Raman",
  "contactNo": "9876543210",
  "password": "SecurePassword123!",
  "mfaSecret": "JBSWY3DPEHPK3PXP",
  "mfaToken": "684920"
}
```

---

## 6. Audit Trail Compliance

Every action in the invitation lifecycle writes an immutable entry into `AuditLog`:
- `STAFF_INVITATION_CREATED`: Captures inviter ID, role assigned, and target email.
- `STAFF_INVITATION_REVOKED`: Captures revoking administrator ID and timestamp.
- `STAFF_ACCOUNT_ACTIVATED`: Captures user activation, role confirmation, and MFA enrollment.

