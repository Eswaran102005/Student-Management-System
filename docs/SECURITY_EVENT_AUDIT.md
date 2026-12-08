# EduAttend – Centralized Security Event & Audit Trail Specification

## 1. Compliance & Security Objective

Institutional compliance (FERPA, GDPR, ISO 27001) mandates a tamper-evident, append-only record of all critical authentication, authorization, registration, and administrative modifications.

EduAttend maintains a centralized `AuditLog` collection capturing every security-relevant transaction with comprehensive actor telemetry.

---

## 2. Audit Trail Data Model

```prisma
model AuditLog {
  id          String   @id @default(uuid()) @map("_id")
  userId      String?
  user        User?    @relation(fields: [userId], references: [id], onDelete: SetNull)
  actorRole   String?  // Super Admin, Admin, Principal, Faculty, Student, etc.
  action      String   // LOGIN, LOGOUT, FAILED_LOGIN, PASSWORD_CHANGE, MFA_ENROLLED, etc.
  module      String   // AUTH, ATTENDANCE, STUDENT_REGISTRATION, USER_RIGHTS, etc.
  entityType  String?  // User, Student, StaffInvitation, AttendanceMaster, etc.
  entityId    String?
  oldValue    String?  // JSON stringified previous state (sanitized)
  newValue    String?  // JSON stringified new state (sanitized)
  ipAddress   String?
  userAgent   String?
  status      String   @default("SUCCESS") // SUCCESS, FAILURE, BLOCKED
  reason      String?
  timestamp   DateTime @default(now())
}
```

---

## 3. Audited Event Taxonomy

| Action Code | Module | Description & Triggers |
|---|---|---|
| `LOGIN_SUCCESS` | `AUTH` | User logged in successfully with valid credentials and MFA (if enabled). |
| `LOGIN_FAILED` | `AUTH` | Invalid password or unverified account attempt. |
| `LOGIN_MFA_CHALLENGE` | `AUTH` | Primary credentials validated; MFA challenge prompted. |
| `MFA_SETUP_SUCCESS` | `AUTH` | User configured TOTP authenticator and verified first code. |
| `MFA_RESET_ADMIN` | `USER_RIGHTS` | Administrator reset a user's MFA enrollment. |
| `ACCOUNT_LOCKED` | `AUTH` | 5 failed login attempts exceeded; account locked for 15m. |
| `SESSION_REVOKED` | `AUTH` | User or administrator terminated an active session. |
| `STUDENT_REGISTRATION_SUBMITTED` | `STUDENT_REGISTRATION` | Prospective student submitted self-registration application. |
| `STUDENT_REGISTRATION_APPROVED` | `STUDENT_REGISTRATION` | Admin approved student; register number assigned. |
| `STUDENT_REGISTRATION_REJECTED` | `STUDENT_REGISTRATION` | Admin rejected student application with formal remarks. |
| `STAFF_INVITATION_CREATED` | `USER_RIGHTS` | Admin dispatched an authorized staff/faculty invitation. |
| `STAFF_INVITATION_REVOKED` | `USER_RIGHTS` | Admin cancelled an unaccepted invitation. |
| `STAFF_ACCOUNT_ACTIVATED` | `USER_RIGHTS` | Invitee completed profile, enrolled in MFA, and activated account. |
| `ATTENDANCE_OVERRIDE` | `ATTENDANCE` | Faculty or Admin modified a historical attendance hour record. |

---

## 4. Sensitive Data Sanitization & Redaction Rules

Under **NO CIRCUMSTANCES** are plaintext passwords, raw OTPs, JWT tokens, or MFA secrets written to the audit log or application stdout.
The following sanitization transformer is enforced across all audit writers:

```typescript
const SENSITIVE_KEYS = ['password', 'passwordHash', 'otp', 'token', 'mfaSecret', 'twoFactorSecret'];

export function sanitizeAuditData(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  const sanitized = Array.isArray(obj) ? [...obj] : { ...obj };
  for (const key of Object.keys(sanitized)) {
    if (SENSITIVE_KEYS.some((s) => key.toLowerCase().includes(s.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object') {
      sanitized[key] = sanitizeAuditData(sanitized[key]);
    }
  }
  return sanitized;
}
```

---

## 5. Security Intelligence Dashboard Integration

Administrators can inspect live security metrics and audit logs directly via `/admin/security`:
- **Real-Time KPIs**: Pending student applications, active invitations, total active sessions, and 24h failed logins.
- **Audit Search**: Full-text search across actor names, emails, action types, and IP addresses.
- **Quick Remediation**: Suspend accounts, terminate rogue sessions, or reset MFA with one click.

