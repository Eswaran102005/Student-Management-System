# EduAttend — Implementation Roadmap & Execution Plan
## Enterprise College Management & Attendance Platform
**Status**: APPROVED IMPLEMENTATION PLAN  
**Target Workload**: 5,000 Concurrent Virtual Users  
**Target Cloud**: AWS ap-south-1 (Mumbai)  

---

## 1. Executive Summary

This roadmap establishes the phased engineering transformation of the existing **EduAttend** system from a developmental prototype into a hardened, production-grade enterprise SaaS platform.

The system supports institutional operations across 10 distinct roles (Super Admin, Principal, Management, HOD, Faculty/Staff, Class Advisor, Exam Cell, Accountant, Student, Parent) with strict resource-scoped permissions, sub-second API latencies, high-concurrency attendance operations, and zero data loss.

---

## 2. Phased Execution Schedule

```mermaid
flowchart TD
    P0["Phase 0: Discovery & Safety Baseline"] --> P1["Phase 1: Critical Security Remediation"]
    P1 --> P2["Phase 2: Advanced RBAC + Scope Authorization"]
    P2 --> P3["Phase 3: Database Architecture & Integrity"]
    P3 --> P4["Phase 4: Attendance Workflow Reliability"]
    P4 --> P5["Phase 5: Extended College Capabilities"]
    P5 --> P6["Phase 6: Professional UI/UX & Mobile Stability"]
    P6 --> P7["Phase 7: Performance & 5,000 VUs Optimization"]
    P7 --> P8["Phase 8: AWS Production IaC Validation"]
    P8 --> P9["Phase 9: Audit, Monitoring & Disaster Recovery"]
    P9 --> P10["Phase 10: Comprehensive Testing & QA Verification"]
```

---

## 3. Phase Breakdown & Deliverables

### Phase 0: Project Discovery and Safety (Completed)
- [x] Complete directory inspection and dependency graph analysis.
- [x] Root `.gitignore` creation to prevent secret leakage.
- [x] Baseline architectural and security documentation generated:
  - `docs/IMPLEMENTATION_ROADMAP.md`
  - `docs/SECURITY_AUDIT.md`
  - `docs/DATABASE_ARCHITECTURE.md`
  - `docs/TECHNICAL_DEBT.md`
  - `docs/CHANGELOG.md`
- [x] Safety boundary verified: zero destructive operations, no collection drops, preserved data.

### Phase 1: Critical Security Remediation (Priority: CRITICAL)
- [ ] **Secret Management**:
  - Remove all hardcoded credentials and fallback secrets from `backend/src/config/environment.ts`.
  - Implement strict Zod environment variable validation at application boot; exit on missing required secrets.
  - Separate development local `.env` from AWS Secrets Manager production retrieval.
- [ ] **Authentication Hardening**:
  - Short-lived JWT access tokens (15 minutes).
  - Refresh token rotation with family reuse detection and immediate session revocation.
  - Secure `POST /api/v1/auth/logout` endpoint clearing both cookies and revoking server-side refresh records.
  - Account lockout protection: 5 consecutive failed attempts = 15-minute lockout with audit logging.
  - Password reset token hashing at rest via SHA-256 with 30-minute one-time expiration.
  - AES-256-GCM encryption of MFA TOTP secrets at rest in database.
  - Enforced MFA challenge check in `POST /api/v1/auth/login` when 2FA is active.
- [ ] **API Security**:
  - Request correlation ID middleware (`X-Correlation-ID`) on all requests and response headers.
  - NoSQL injection input sanitization middleware.
  - Strict Helmet headers and scoped CORS whitelist.

### Phase 2: Advanced Authorization System (Priority: CRITICAL)
- [ ] Expand role architecture to support all 10 roles:
  1. Super Admin
  2. Principal
  3. Management
  4. HOD
  5. Faculty / Staff
  6. Class Advisor
  7. Exam Cell
  8. Accountant
  9. Student
  10. Parent
- [ ] Implement Resource-Scoped Authorization:
  - Department-level access.
  - Programme-level access.
  - Batch-level access.
  - Section-level access.
  - Student-specific access.
- [ ] Database-level scope enforcement preventing horizontal parameter tampering.
- [ ] Default-deny policy and permission caching in Valkey/Redis.

### Phase 3: Database Architecture and Data Integrity (Priority: CRITICAL)
- [ ] Persistence Layer Realignment:
  - Establish a Repository Interface Pattern (`IStudentRepository`, `IAttendanceRepository`, `IMasterRepository`, etc.).
  - Abstract data access from raw ORM models to allow portability between MongoDB Atlas, self-hosted MongoDB, and future SQL adapters.
- [ ] Indexing & Query Optimization:
  - MongoDB compound unique index on `AttendanceHeader: (programmeId, batchId, sectionId, date, hour)`.
  - Indexes on `Student: registerNo, (programmeId, batchId, sectionId, status)`.
  - Indexes on `MLODEntry: studentId, (fromDate, toDate)`.
- [ ] Concurrency & Transactions:
  - Replace check-then-act attendance creation with atomic operations.
  - Strict connection pooling: `minPoolSize: 10`, `maxPoolSize: 75`, `waitQueueTimeoutMS: 5000`.

### Phase 4: Attendance and Academic Workflow Reliability (Priority: HIGH)
- [ ] Atomic bulk attendance submission with audit logging of both old and new statuses.
- [ ] Strict attendance locking: prevent modifications once deadline passes or when locked by administrator.
- [ ] Formal attendance correction request & approval workflow for locked sessions.
- [ ] Faculty attribution tracking on every modification.
- [ ] Academic calendar compliance: enforce non-working day, holiday, and semester date boundaries.

### Phase 5: Complete College Management Capabilities (Priority: HIGH)
- [ ] Enhance existing 16 modules (Attendance, ML/OD, Long Absent, Reports, Masters, Calendar, etc.).
- [ ] Architectural models, validation schemas, and service contracts for future modules:
  - Faculty & Department Management.
  - Timetable Management & Subject Allocation.
  - Examination & Internal Assessment.
  - Fee & Scholarship Management.
  - Certificate & Grievance Workflows.

### Phase 6: Professional UI/UX and Mobile Reliability (Priority: HIGH)
- [ ] Mobile navigation stability: zero layout flicker, smooth drawer slide and backdrop fade.
- [ ] `<AnimatePresence mode="wait">` module page transitions with 300ms total duration and zero sub-pixel scale blur.
- [ ] Route-level Suspense boundaries preventing full app unmounts.
- [ ] Responsive design verification across desktop, tablet, and mobile viewports.
- [ ] Full light/dark theme contrast compliance (WCAG 2.2 AA).

### Phase 7: Performance and 5,000 Concurrent Users (Priority: HIGH)
- [ ] Multi-tier Redis / Valkey caching:
  - Cascading masters cache (`programme:batch:section`).
  - Active semester and day order cache.
  - User permissions cache with event-driven invalidation.
- [ ] BullMQ background worker separation for heavy operations:
  - Async PDF and Excel generation.
  - Bulk student CSV imports.
  - Email dispatch and scheduled reports.
- [ ] Idempotent worker jobs with retries, exponential backoff, and DLQ.

### Phase 8: AWS Production Infrastructure (Priority: HIGH)
- [ ] Audit and validate Terraform configurations for AWS `ap-south-1` (Mumbai):
  - CloudFront + S3 static hosting with Origin Access Control (OAC).
  - AWS WAF with IP reputation, rate limiting, and OWASP Top 10 rule groups.
  - Application Load Balancer with HTTPS termination.
  - ECS Fargate API and Worker tasks with autoscaling (4 to 20 API tasks, 2 to 8 Worker tasks).
  - Amazon ElastiCache for Valkey (Multi-AZ with auto-failover).
  - AWS Secrets Manager and KMS encryption.

### Phase 9: Audit, Monitoring and Disaster Recovery (Priority: HIGH)
- [ ] Structured JSON logging with request correlation IDs across all micro-operations.
- [ ] Comprehensive audit trail capturing actor ID, action, resource, previous state, new state, and timestamp.
- [ ] Disaster recovery targets: RPO < 15 minutes, RTO < 1 hour with automated snapshot policies.

### Phase 10: Testing and Quality Assurance (Priority: HIGH)
- [ ] Automated Vitest unit and integration test suites for all modules.
- [ ] Security test coverage (Broken access control, horizontal privilege escalation, token reuse, rate limiting).
- [ ] Realistic 5,000 VU load test verification using k6 scripts.

---

## 4. Verification Gate Criteria

Each phase must satisfy the following gate criteria before progressing:
1. TypeScript compilation passes with zero errors on both backend and frontend.
2. Unit and integration tests pass cleanly.
3. No destructive database changes or data loss.
4. Security checklist verification.
5. Documentation updated in `docs/CHANGELOG.md`.

