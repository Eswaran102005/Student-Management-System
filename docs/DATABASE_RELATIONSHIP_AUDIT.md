# DATABASE_RELATIONSHIP_AUDIT.md — Prisma Schema & Data Integrity Audit

Provider: **MongoDB** via **Prisma ORM** (`backend/prisma/schema.prisma`, 48 models).

---

## 1. Entity Groups & Referential Integrity

### Identity, Access & Sessions (9 models)
- **`User`** (`email` `@unique`) -> belongs to `Role` (`roleId`), has many `Permission` indirect via `Role`, `UserSession`, `PasswordResetToken`, `LoginHistory`, `AuditLog`, `NotificationPreference` (1:1 via `userId` `@unique`), `InAppNotification`, `SentMessages`/`ReceivedMessages`.
- **`Role`** (`name` `@unique`) -> has many `User` and `Permission`.
- **`Module`** (`name` `@unique`, `code` `@unique`) -> has many `Permission`.
- **`Permission`** -> composite uniqueness `@@unique([roleId, moduleId])`.
- **`UserSession`** (`token` `@unique`), **`PasswordResetToken`** (`token` `@unique`), **`StaffInvitation`** (`tokenHash` `@unique`), **`EmailVerificationOtp`**, **`StudentSelfRegistration`** (`email` `@unique`, `applicationId` `@unique`).

### Academic Hierarchy & Students (7 models)
```
AcademicYear (name @unique)
  └── Semester (@@unique([academicYearId, semesterNumber]))
Department / Programme (code @unique)
  └── Batch (@@unique([programmeId, name]))
        └── Section (@@unique([batchId, name]))
              └── Student (applicationId @unique, registerNo @unique)
```
- `Proforma` (`code` `@unique`): Stores attendance slab rules (`PROFORMA_A`, `PROFORMA_B`, `PROFORMA_C`).
- Hierarchy validations (`validateAcademicHierarchy` in controllers and `MasterRepository`) verify parent existence and active state before creating/updating child entities or registering students.

### Calendar & Day Order (9 models)
- `Holiday` (`date` `@unique`), `NonWorkingDay` (`date` `@unique`), `CalendarLevel` (`code` `@unique`), `HourMapping` (linked to `calendarLevelId`), `Activity`, `SubActivity` (linked to `activityId`), `WorkingDaySplit`, `CourseCalendarConfig`, `DayOrderAllocation` (`@@unique([semesterId, date])`).

### Attendance, Leaves, Approvals & Analytics (9 models)
- `AttendanceHeader` (`@@unique([programmeId, batchId, sectionId, date, hour])`) -> has many `AttendanceDetail` (`@@unique([attendanceHeaderId, studentId])`) & `AttendanceAudit`.
- `MLODEntry`, `LongAbsent`, `BoostUpRequest` (linked to `studentId`, `proformaId`, `requestedById`, `approvedById`).
- `CorrectionRequest` (linked to `attendanceHeaderId`), `SubstituteAssignment` (`@@unique([date, hour, originalStaffId])`), `LeaveRequest`, `StudentNote`, `RecycleBinItem`.

### Notifications, Scheduling, Settings & Messaging (14 models / remaining entities)
- `FeatureSetting` (`key` `@unique`), `InAppNotification`, `NotificationTemplate` (`code` `@unique`), `NotificationLog`, `NotificationPreference` (`userId` `@unique`), `ScheduledReport`, `InternalMessage`, `MessageRecipient` (`@@unique([messageId, recipientId])`), `MessageAttachment`.

---

## 2. Transaction Safety, Duplicate Prevention & Integrity Fixes Verified
1. **Atomic Attendance Save (`AttendanceRepository.saveOrUpdateAttendance`)**: Executes `AttendanceHeader`, `AttendanceDetail`, and `AttendanceAudit` writes inside `prisma.$transaction(async (tx) => ...)`, preventing partial saves on concurrent edits.
2. **Atomic Bulk Import (`bulk.controller.ts:confirmStudentImport`)**: Executes student creation, user provisioning, and register number allocation inside `$transaction`, eliminating partial batch failures.
3. **Correction Approval (`workflows.controller.ts:reviewCorrectionRequest`)**: Wraps header unlock/status updates, `AttendanceDetail` overrides, and `AttendanceAudit` records inside `$transaction`.
4. **Sequential Register Number Generation**: Scans numeric suffixes across existing students in `${progCode}-${batchYear}-${secCode}-${seq}` format so deletions never cause duplicate register number collisions.
5. **Cascade / Sync Consistency**: `updateStudentStatus` synchronizes `Student.status` (`INACTIVE`/`DISCONTINUED` <-> `User.status = 'INACTIVE'`). `Holiday` & `NonWorkingDay` queries use `[utcStart, utcEnd) OR localStart` to avoid timezone drift across UTC vs local timestamps.
6. **Student Registration Re-Submission**: Rejected `StudentSelfRegistration` records are safely cleared/replaced on verified re-submission while preserving `email`/`applicationId` uniqueness constraints.

