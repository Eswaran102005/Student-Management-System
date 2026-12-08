# EduAttend – Secure Student Email Verification & Self-Registration Workflow

## 1. Overview & Business Requirements

EduAttend provides a secure, self-service student registration workflow allowing prospective or newly admitted students to register their institutional profile without compromising system security.

### Core Principles
1. **Public Accessibility**: Students can initiate registration from the public login screen (`/register/student`).
2. **Zero Plaintext Secrets**: OTP codes are never stored in plaintext. Only cryptographically secure SHA-256 hashes are persisted in the database.
3. **Strict Gatekeeping**: Successful email verification produces a single-use, time-limited `verificationTicket`. Submitting the registration consumes this ticket atomically.
4. **Institutional Review Gate**: Self-registered accounts are **NEVER** activated immediately. They enter `PENDING_APPROVAL` status until an authorized Academic Administrator verifies documents and approves admission.
5. **Atomic Provisioning**: Upon approval, the system assigns a sequential register number (e.g., `REG-2026-0042`), creates the official `Student` entity, provisions a corresponding `User` account with the `Student` role, and dispatches a welcome email.

---

## 2. End-to-End Registration Flow

```
   [Student]                                [Backend API]                           [Academic Admin]
       │                                          │                                         │
       ├─ 1. Enter Email & Name ─────────────────>│                                         │
       │                                          ├─ Check duplicate User/Student           │
       │                                          ├─ Generate 6-digit OTP (crypto.randomInt)│
       │                                          ├─ Store SHA-256 hash in DB               │
       │                                          └─ Send Branded Email (Nodemailer)        │
       │<─ 2. Receive 6-Digit Email OTP ──────────┤                                         │
       │                                          │                                         │
       ├─ 3. Submit OTP ─────────────────────────>│                                         │
       │                                          ├─ Compare SHA-256(input) == DB hash      │
       │                                          ├─ Verify attempts <= 5, not expired      │
       │                                          └─ Issue Single-Use Verification Ticket   │
       │<─ 4. Return Verification Ticket ─────────┤                                         │
       │                                          │                                         │
       ├─ 5. Complete Profile & Academic Info ───>│                                         │
       │     (with Verification Ticket)           ├─ Consume verification ticket            │
       │                                          ├─ Store StudentSelfRegistration          │
       │                                          │  (status: PENDING_APPROVAL)             │
       │                                          └─ Notify Admins in-app                   │
       │<─ 6. Application Ref & Pending Status ───┤                                         │
       │                                          │                                         │
       │                                          │<─ 7. Review Pending Registrations ──────┤
       │                                          │     (GET /admin/students/pending)       │
       │                                          │                                         │
       │                                          │<─ 8. Approve Application ───────────────┤
       │                                          │     (POST /admin/students/:id/review)   │
       │                                          ├─ Generate Sequential Register No        │
       │                                          ├─ Create Student Record                  │
       │                                          ├─ Create User (Role: Student)            │
       │                                          └─ Send Activation & Login Email          │
       │<─ 9. Welcome Email with Register No ─────┤                                         │
```

---

## 3. Cryptographic Security & OTP Engine

### 3.1 6-Digit OTP Generation
Generated using Node.js `crypto.randomInt(100000, 1000000)`:
```typescript
const rawOtp = crypto.randomInt(100000, 1000000).toString();
const otpHash = crypto.createHash('sha256').update(rawOtp).digest('hex');
```

### 3.2 Security Controls Matrix
| Guardrail | Enforcement Mechanism | Purpose |
|---|---|---|
| **Hash Storage** | `otpHash = SHA256(rawOtp)` | Prevents database snapshot leaks from exposing active verification codes. |
| **Expiry Lifetime** | 10 Minutes (`expiresAt: now + 10m`) | Limits exposure window for intercepted or abandoned codes. |
| **Rate Limiting** | Max 10 requests per IP/Email per 15 mins (Redis) | Protects email gateway against flooding and abuse. |
| **Resend Cooldown** | 60 Seconds (`resendCooldown: now + 60s`) | Prevents rapid spamming of the mail server. |
| **Max Failed Attempts** | 5 Attempts (`attempts >= maxAttempts`) | Invalidates code permanently after 5 wrong tries to defeat brute-force. |
| **Single-Use Ticket** | `verificationTicket = randomBytes(32).hex` | Ensures email verification cannot be replayed or hijacked. Ticket expires in 30 minutes. |

---

## 4. REST API Endpoints

### 4.1 Public Endpoints

#### `POST /api/v1/auth/student/register/send-otp`
Initiates student registration email verification.
- **Request Body**:
```json
{
  "email": "student.applicant@example.com",
  "fullName": "Aarav Sharma"
}
```
- **Response (HTTP 200)**:
```json
{
  "success": true,
  "message": "A 6-digit verification code has been dispatched to student.applicant@example.com."
}
```

#### `POST /api/v1/auth/student/register/verify-otp`
Verifies submitted OTP and exchanges it for a single-use ticket.
- **Request Body**:
```json
{
  "email": "student.applicant@example.com",
  "otp": "492018"
}
```
- **Response (HTTP 200)**:
```json
{
  "success": true,
  "message": "Email verified successfully.",
  "data": {
    "verificationTicket": "4a7f09c218e8...",
    "email": "student.applicant@example.com"
  }
}
```

#### `POST /api/v1/auth/student/register/submit`
Submits full institutional admission details.
- **Payload Requirements**:
  - `verificationTicket`: Single-use token issued in step 4.1.
  - `fullName`, `email`, `password` (Argon2id compliant), `contactNo`.
  - `fatherName`, `fatherMobileNo`, `district`, `state`, `pinCode`.
  - `applicationId`: Unique admission application reference.
  - `programmeId`, `batchId`, `sectionId`: Cascading academic hierarchy selections.
- **Response (HTTP 201)**:
```json
{
  "success": true,
  "message": "Student registration submitted successfully. Your account is pending institutional approval.",
  "data": {
    "registrationId": "a9018e42-...",
    "applicationId": "APP-2026-0012",
    "status": "PENDING_APPROVAL"
  }
}
```

---

### 4.2 Administrator Review Endpoints (RBAC: `STUDENT_REGISTRATION`)

#### `GET /api/v1/admin/students/registrations/pending`
Lists pending registrations with filters for status, department, and search terms.

#### `POST /api/v1/admin/students/registrations/:id/review`
Approves or rejects the registration.
- **Request Body (Approve)**:
```json
{
  "action": "APPROVE",
  "remarks": "Documents verified against board marksheet."
}
```
- **Response (HTTP 200)**:
```json
{
  "success": true,
  "message": "Student registration approved successfully. Register No: REG-2026-0001 assigned.",
  "data": {
    "registerNo": "REG-2026-0001",
    "status": "APPROVED"
  }
}
```

---

## 5. Verification Test Suite

All flows are verified under automated testing in `backend/tests/notifications_security_registration.test.ts`:
- Rejection on existing account email.
- 60-second cooldown enforcement on duplicate send.
- Counter decrement and lockout on invalid OTP codes.
- Successful verification and single-use ticket consumption.
- Prevention of ticket reuse.
- Admin review and automatic provisioning of `Student` and `User` records.

