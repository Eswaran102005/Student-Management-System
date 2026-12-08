# EduAttend – User Management & Institutional RBAC Architecture

## Executive Summary
This document outlines the architectural upgrade that removes all demo accounts, eliminates public demo logins, and enforces centralized, server-side Admin and Principal controlled user lifecycle management for EduAttend.

---

## 1. Demo Credentials Elimination
- **Frontend Purge**: Removed all hardcoded demo credentials, 1-tap quick login buttons, and default passwords (`Password123!`) from `frontend/src/pages/auth/LoginPage.tsx`.
- **Institutional Access Only**: Login requires explicit institutional credentials (email and password) verified with Argon2id / bcrypt.
- **Activation Flow**: Replaced public registration shortcuts with `/invitation/accept` enabling invited users to verify email and configure their password securely.

---

## 2. Server-Side RBAC Enforcement Matrix

| Role | Can Create / Invite Users? | Can Manage Account Status? | Allowed Dashboard |
|---|---|---|---|
| **Super Admin** | Yes (Platform-wide) | Yes (All users) | `/` (Admin Telemetry) |
| **Admin** | Yes (Institutional) | Yes (Non-Super Admin) | `/` (Admin Dashboard) |
| **Principal** | Yes (Institutional) | Yes (Non-Super Admin) | `/` (Principal Analytics) |
| **HOD** | **No (403 Forbidden)** | **No (403 Forbidden)** | `/` (Department Dashboard) |
| **Faculty** | **No (403 Forbidden)** | **No (403 Forbidden)** | `/` (Faculty Dashboard) |
| **Staff** | **No (403 Forbidden)** | **No (403 Forbidden)** | `/` (Staff Dashboard) |
| **Student** | **No (403 Forbidden)** | **No (403 Forbidden)** | `/portal/student` |
| **Parent** | **No (403 Forbidden)** | **No (403 Forbidden)** | N/A |

### Escalation Protection
- Only `Super Admin` can invite or assign the `Super Admin` role. Attempts by `Admin` or `Principal` return `403 Forbidden`.
- Users cannot modify their own role, suspend their own account, or delete themselves.

---

## 3. Account Lifecycle & Status Governance

```mermaid
stateDiagram-v2
    [*] --> INVITATION_PENDING: Admin/Principal Creates User
    INVITATION_PENDING --> ACTIVE: User Accepts Token & Verifies Email
    ACTIVE --> SUSPENDED: Admin/Principal Suspends Account
    SUSPENDED --> ACTIVE: Admin/Principal Reactivates Account
    ACTIVE --> DEACTIVATED: Admin/Principal Deactivates Account
    INVITATION_PENDING --> EXPIRED: 72 Hours Elapsed
    EXPIRED --> INVITATION_PENDING: Admin/Principal Resends Invitation
```

### Status Enforcement Rules
- **ACTIVE**: Normal authorized access according to role permissions.
- **INVITATION_PENDING**: Account created but awaiting user activation. Login attempts return `403 Forbidden: Account invitation is pending activation. Please verify your official email.`
- **SUSPENDED**: Account locked. All active sessions immediately revoked from Redis / database. Login attempts return `403 Forbidden: Account has been suspended.`
- **DEACTIVATED**: Permanent account retirement. Login blocked. Preserves audit logs and historical attendance links.

---

## 4. RESTful API Endpoints (`/api/v1/admin/users`)

| Method | Endpoint | Description | Guard |
|---|---|---|---|
| `GET` | `/api/v1/admin/users` | List institutional users with filters & pagination | `Super Admin`, `Admin`, `Principal` |
| `POST` | `/api/v1/admin/users/invite` | Role-specific invitation creation | `Super Admin`, `Admin`, `Principal` |
| `PATCH` | `/api/v1/admin/users/:id/status` | Update account status (ACTIVE, SUSPENDED, DEACTIVATED) | `Super Admin`, `Admin`, `Principal` |
| `PATCH` | `/api/v1/admin/users/:id` | Update personal and assignment details | `Super Admin`, `Admin`, `Principal` |
| `POST` | `/api/v1/admin/users/:id/resend-invitation` | Re-dispatch single-use activation invitation | `Super Admin`, `Admin`, `Principal` |
| `POST` | `/api/v1/admin/users/:id/reset-password` | Admin-initiated password reset dispatch | `Super Admin`, `Admin`, `Principal` |
| `DELETE` | `/api/v1/admin/users/:id` | Safeguarded removal or deactivation | `Super Admin`, `Admin`, `Principal` |

---

## 5. Security & Cryptography
- **Token Generation**: 64-character random hex token generated using Node.js `crypto.randomBytes(32)`.
- **Token Storage**: Only SHA-256 hashes (`crypto.createHash('sha256')`) are persisted in MongoDB. Raw tokens are never stored.
- **Single-Use Enforcement**: Tokens are invalidated immediately upon consumption or when revoked.
- **Time-to-Live (TTL)**: Configured with 72-hour expiry window.

