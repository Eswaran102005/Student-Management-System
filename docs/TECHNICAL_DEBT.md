# Technical Debt Register & Refactoring Plan
## EduAttend — Student Management & Attendance System
**Date**: November 2026  
**Status**: ACTIVE TRACKING & REMEDIATION  

---

## 1. Technical Debt Inventory

| Category | Item Description | Impact | Priority | Target Remediation |
| :--- | :--- | :--- | :--- | :--- |
| **Architecture** | Direct ORM coupling in controllers | Tight coupling makes unit testing difficult and blocks database portability. | High | Phase 3 Repository Pattern |
| **Security** | Hardcoded secrets in `environment.ts` | Secret exposure risk; silent fallback to insecure defaults in production. | Critical | Phase 1 Environment Validation |
| **Security** | Plaintext reset tokens and MFA secrets | Database read compromise exposes user accounts and TOTP keys. | Critical | Phase 1 Token & Secret Encryption |
| **Authorization** | Missing resource-scoped permissions | Faculty can access any section's attendance by tampering with URL query parameters. | Critical | Phase 2 Resource Scopes |
| **Concurrency** | Non-atomic attendance creation | Race conditions cause duplicate attendance header documents. | High | Phase 3 / 4 Atomic Upsert |
| **Performance** | Synchronous PDF & Excel generation | Large exports tie up the Node.js event loop, degrading API response times. | High | Phase 7 BullMQ Workers |
| **Performance** | In-memory rate limiting fallback | In-memory limits fail behind multiple ECS tasks; memory leaks under high IP volume. | Medium | Phase 1 / 7 Redis Limiter |
| **Testing** | Missing negative security tests | Lack of tests for IDOR, privilege escalation, and token reuse. | High | Phase 10 QA Suite |

---

## 2. Refactoring Strategy

### 2.1 Decoupling Data Access from Business Controllers
- **Problem**: Controllers such as `attendance.controller.ts` (504 lines) mix HTTP parsing, validation, multi-step queries, calculations, and response formatting in single functions.
- **Solution**:
  - Extract database queries into dedicated Repositories (`AttendanceRepository`, `StudentRepository`, `MasterRepository`).
  - Controllers remain thin HTTP coordinators focusing on input parsing, calling domain services, and returning structured responses.

### 2.2 Standardizing Password Hashing Across Services
- **Problem**: Legacy bcrypt hashing exists alongside Argon2id; `changePassword` used `bcrypt.compare` while `login` used `verifyPassword`.
- **Solution**:
  - Standardize all authentication flows to use `backend/src/utils/password.ts`.
  - Transparently upgrade legacy bcrypt hashes to Argon2id upon successful authentication.

### 2.3 Eliminating Double Suspense and Scale Jitter in UI
- **Problem**: Root `<Suspense>` unmounted the entire shell on navigation; fractional CSS scale transforms caused text blur on mobile.
- **Solution**:
  - Route `<Suspense>` contained within `<main>` content container.
  - Page transition timings tuned to 120ms exit / 180ms enter with zero scale transform.

