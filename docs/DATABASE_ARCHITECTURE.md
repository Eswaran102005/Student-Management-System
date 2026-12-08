# Database Architecture & Data Integrity Specification
## EduAttend — Student Management & Attendance System
**Target Database**: MongoDB Atlas (Primary) & Self-Hosted MongoDB (Portable)  
**ORM / Data Layer**: Prisma ORM (Primary Query Engine) + Repository Abstraction Layer  
**Connection Pool**: Bounded M40 Cluster Concurrency (1,500 total connections)  

---

## 1. Architectural Reality & ORM Strategy

The audit of the existing codebase identified two parallel database artifacts:
1. **Prisma ORM (`backend/prisma/schema.prisma`)**: Configured with the MongoDB provider (`datasource db { provider = "mongodb" }`). All 15 active business controllers, authentication middleware, and seed scripts query MongoDB through `prisma` (`backend/src/prisma.ts`).
2. **Mongoose Models (`backend/src/models/*.ts`)**: 26 structured schemas and compound index definitions are present, with a connection lifecycle managed in `backend/src/config/database.ts`.

### Strategy: Repository Abstraction Pattern
To avoid breaking working business logic while ensuring zero-vendor-lockin and preparing for future portability:
- Maintain `prisma` as the underlying MongoDB engine.
- Introduce clean **Repository Interfaces** (`IUserRepository`, `IStudentRepository`, `IAttendanceRepository`, `IMasterRepository`, etc.).
- Controllers interact with the domain repository interfaces rather than raw ORM client instances.
- Enables future drop-in PostgreSQL or native MongoDB driver adapters without touching business services or routing logic.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    AcademicYear ||--o{ Semester : "contains"
    Programme ||--o{ Batch : "has"
    Batch ||--o{ Section : "subdivides into"
    Section ||--o{ Student : "enrolls"
    User ||--o{ AttendanceHeader : "marks"
    AttendanceHeader ||--o{ AttendanceDetail : "contains"
    AttendanceHeader ||--o{ AttendanceAudit : "tracks modifications"
    Student ||--o{ AttendanceDetail : "status marked for"
    Student ||--o{ MLODEntry : "submits"
    Student ||--o{ LongAbsent : "designated"
    User }|--|| Role : "assigned"
    Role ||--o{ Permission : "grants"
    Permission }|--|| Module : "scopes to"
```

---

## 3. High-Throughput Indexing Architecture

To support **5,000 concurrent virtual users** without query degradation or table scans, the following compound and unique indexes are enforced:

### 3.1 Attendance Collections
- `AttendanceHeader`:
  - `(programmeId: 1, batchId: 1, sectionId: 1, date: 1, hour: 1)` — **UNIQUE Compound Index** (prevents duplicate headers during simultaneous submissions).
  - `(date: 1, sectionId: 1)` — For daily attendance reporting.
  - `(markedById: 1, createdAt: -1)` — For faculty audit queries.
- `AttendanceDetail`:
  - `(attendanceHeaderId: 1, studentId: 1)` — **UNIQUE Compound Index** (prevents duplicate student marking within the same hour).
  - `(studentId: 1, status: 1)` — For rapid semester percentage aggregation.
- `AttendanceAudit`:
  - `(attendanceHeaderId: 1, changedAt: -1)` — For timetable drawer audit history.
  - `(studentId: 1, changedAt: -1)` — For student modification audit trail.

### 3.2 Student & Academic Master Collections
- `Student`:
  - `registerNo` — **UNIQUE Index** (case-insensitive register number lookup).
  - `(programmeId: 1, batchId: 1, sectionId: 1, status: 1)` — Primary roster query index.
  - `(status: 1)` — For active/inactive/long-absent filtering.
- `MLODEntry`:
  - `(studentId: 1, fromDate: 1, toDate: 1)` — Rapid conflict detection.
  - `(fromDate: 1, toDate: 1)` — For daily attendance sheet integration.
- `LongAbsent`:
  - `(studentId: 1, startDate: 1)` — Active long-absent tracking.

### 3.3 Security & System Collections
- `User`:
  - `email` — **UNIQUE Index** (lowercase).
  - `roleId` — RBAC permission lookups.
- `PasswordResetToken`:
  - `token` (hashed) — **UNIQUE Index**.
  - `expiresAt` — TTL Index for automated document expiration.
- `UserSession`:
  - `refreshTokenHash` — **UNIQUE Index**.
  - `userId` — Active session queries.

---

## 4. Concurrency, Race Condition & Idempotency Safeguards

### 4.1 Eliminating Check-Then-Act in Attendance Marking
- **Current Defect**: `attendance.controller.ts` calls `prisma.attendanceHeader.findFirst(...)`, then if null calls `prisma.attendanceHeader.create(...)`. Concurrent requests from the same or different staff create duplicate headers.
- **Remediation**:
  1. Enforce MongoDB unique compound index on `(programmeId, batchId, sectionId, date, hour)`.
  2. Use atomic upsert (`prisma.attendanceHeader.upsert(...)` or `$transaction`).
  3. Catch Mongo error code `11000` (duplicate key) and gracefully fall back to updating the existing record rather than failing the transaction.

### 4.2 Idempotency Keys on Mutations
- All attendance save/modify endpoints support the `X-Idempotency-Key` header.
- Valkey/Redis caches the response for 24 hours. Duplicate submissions return the identical confirmed response without re-executing database writes.

### 4.3 Optimistic Concurrency Control (OCC)
- Modifying locked attendance requires a version check or transaction lock.
- If two staff members attempt to modify the same hour simultaneously, the second write is rejected with `409 Conflict: Attendance record was modified by another user`.

---

## 5. Connection Pool Configuration for 5,000 VUs

| Parameter | Configuration | Justification |
| :--- | :--- | :--- |
| `minPoolSize` | **10** | Pre-warmed sockets per task to eliminate initial handshake latency. |
| `maxPoolSize` | **75** | Across 20 ECS API tasks: $20 \times 75 = 1,500$ maximum sockets. Safely within MongoDB Atlas M40 limits (max 1,500–2,000). |
| `maxIdleTimeMS` | **30000** (30s) | Reclaims idle connection resources during off-peak campus hours. |
| `waitQueueTimeoutMS` | **5000** (5s) | Fails fast rather than hanging indefinitely if connection pool is saturated. |
| `socketTimeoutMS` | **45000** (45s) | Protects against dead sockets without prematurely terminating long exports. |

