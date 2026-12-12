# DATABASE_INTEGRITY_AUDIT.md — Prisma vs Mongoose & Data Consistency Audit

Provider: **MongoDB Atlas** accessed via **Prisma ORM** (`backend/prisma/schema.prisma`, `48` models) and legacy **Mongoose** (`backend/src/models/*.ts`, `database.ts`).

---

## 1. Dual Database Path Mapping (Prisma vs Mongoose)

| Layer | File(s) | Active Runtime Usage | Connection Pool & Readiness | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Prisma ORM** | `backend/src/prisma.ts`, `backend/prisma/schema.prisma`, all controllers & repositories | **100% of active API queries, mutations, and transactions** (`48` models) | Uses `DATABASE_URL` pool; verified in `/health/readiness` via `prisma.$runCommandRaw({ ping: 1 })` and disconnected in `server.ts` `handleShutdown` | **FIXED** |
| **Mongoose** | `backend/src/config/database.ts`, `backend/src/models/{auth,calendar,master,attendance}.models.ts` | **0 imports** across `backend/src/controllers`, `services`, `repositories` | Opens a secondary connection pool (`minPoolSize: 10, maxPoolSize: 75`) in `server.ts` (`startDatabaseConnection()`) | **RISK** |

*Recommendation (Non-Breaking)*: Kept Mongoose models and `database.ts` intact per non-destructive audit rule; future cleanup can retire `database.ts` & `backend/src/models/*.ts` once telemetry dashboards are migrated purely to Prisma.

---

## 2. Schema Constraints, Transactions & Integrity Controls

- **Unique Constraints**: `User.email`, `Role.name`, `Module.code/name`, `Permission(roleId,moduleId)`, `AcademicYear.name`, `Programme.code`, `Batch(programmeId,name)`, `Semester(academicYearId,semesterNumber)`, `Section(batchId,name)`, `Proforma.code`, `Student.applicationId`, `Student.registerNo`, `Holiday.date`, `NonWorkingDay.date`, `DayOrderAllocation(semesterId,date)`, `AttendanceHeader(programmeId,batchId,sectionId,date,hour)`, `AttendanceDetail(attendanceHeaderId,studentId)`, `SubstituteAssignment(date,hour,originalStaffId)`, `MessageRecipient(messageId,recipientId)`.
- **Atomic Transactions (`prisma.$transaction`)**:
  - `AttendanceRepository.saveOrUpdateAttendance`: Atomic `AttendanceHeader` + `AttendanceDetail` + `AttendanceAudit`.
  - `bulk.controller.ts:confirmStudentImport`: Atomic student creation + `User` provisioning + register number sequencing.
  - `workflows.controller.ts:reviewCorrectionRequest`: Atomic correction approval + header/detail update + audit trail.
- **Hierarchy & Status Sync**:
  - `validateAcademicHierarchy` verifies parent-child linkage and active flags (`Programme -> Batch -> Section`).
  - `updateStudentStatus` synchronizes `Student.status` (`INACTIVE`/`DISCONTINUED`) with `User.status`.
  - Sequential register numbers scan max existing numeric suffixes (`${progCode}-${batchYear}-${secCode}-${seq}`), avoiding collisions after deletions.
- **Timezone Safety**: `attendance.controller.ts` checks `OR: [{ date: { gte: targetDate, lt: dayEnd } }, { date: localDayStart }]` so UTC-midnight and local-midnight holidays/non-working days both resolve consistently.

