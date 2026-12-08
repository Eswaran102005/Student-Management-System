# Database Schema Specification

## Database Architecture: MongoDB Atlas & Mongoose

This document defines the schema, indexing strategy, and relational architecture for the **Student Management & Attendance System**, deployed on **MongoDB Atlas** (`eduattend` database).

---

## 1. Relational Entity Overview (26 Collections)

```mermaid
erDiagram
    AcademicYear ||--o{ Semester : "contains"
    AcademicYear ||--o{ Holiday : "schedules"
    Course ||--o{ Programme : "groups"
    Programme ||--o{ Batch : "offers"
    Batch ||--o{ Section : "subdivides"
    Section ||--o{ Student : "enrolls"
    
    Role ||--o{ User : "assigns"
    Role ||--o{ Permission : "defines"
    Module ||--o{ Permission : "guards"
    
    CalendarLevel ||--o{ HourMapping : "splits"
    CalendarLevel ||--o{ CalendarMapping : "maps to Programme"
    CalendarLevel ||--o{ NonWorkingDay : "designates"
    Semester ||--o{ DayOrder : "allocates"
    
    Student ||--o{ AttendanceDetail : "marks"
    Attendance ||--|{ AttendanceDetail : "embeds"
    Student ||--o{ MlOdRecord : "applies"
    Student ||--o{ LongAbsentRecord : "tracks"
    Student ||--o{ BoostupRequest : "requests"
    
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "logs"
```

---

## 2. Collection Specifications

### 2.1 Auth & User Rights

#### 1. `users`
- `_id`: ObjectId
- `email`: String (Unique, Indexed)
- `passwordHash`: String (bcrypt, salt rounds 10)
- `fullName`: String
- `contactNo`: String (Optional)
- `roleId`: ObjectId $\to$ `roles`
- `status`: String (`ACTIVE`, `INACTIVE`, `SUSPENDED`)
- `twoFactorEnabled`: Boolean (Default: false)
- `twoFactorSecret`: String (Optional)
- `timestamps`: `createdAt`, `updatedAt`

#### 2. `roles`
- `_id`: ObjectId
- `name`: String (Unique: `Admin`, `Principal`, `Staff`, `Student`)
- `description`: String
- `isSystem`: Boolean (Default: false)
- `timestamps`: `createdAt`, `updatedAt`

#### 3. `modules`
- `_id`: ObjectId
- `name`: String (Unique)
- `code`: String (Unique, Uppercase: e.g., `DASHBOARD`, `ATTENDANCE`, `REPORTS`)
- `menuOrder`: Number (Default: 0)
- `icon`: String
- `isActive`: Boolean (Default: true)
- `timestamps`: `createdAt`, `updatedAt`

#### 4. `permissions`
- `_id`: ObjectId
- `roleId`: ObjectId $\to$ `roles`
- `moduleId`: ObjectId $\to$ `modules`
- `canView`: Boolean
- `canCreate`: Boolean
- `canEdit`: Boolean
- `canDelete`: Boolean
- `canExport`: Boolean
- `canApprove`: Boolean
- `otherRights`: String (Comma-delimited or custom tags)
- **Index**: Compound `{ roleId: 1, moduleId: 1 }` (Unique)

---

### 2.2 Master Data & Student Enrollment

#### 5. `academicYears`
- `_id`: ObjectId
- `name`: String (Unique, e.g., `2024-2025`)
- `startDate`: Date
- `endDate`: Date
- `isActive`: Boolean

#### 6. `courses`
- `_id`: ObjectId
- `code`: String (Unique, e.g., `BCA`, `BSC_CS`)
- `name`: String
- `department`: String
- `durationYears`: Number (Default: 3)
- `isActive`: Boolean

#### 7. `programmes`
- `_id`: ObjectId
- `code`: String (Unique, e.g., `BCA`, `BSC_IT`)
- `name`: String
- `courseId`: ObjectId $\to$ `courses`
- `department`: String
- `isActive`: Boolean

#### 8. `batches`
- `_id`: ObjectId
- `name`: String (e.g., `2024-2027`)
- `programmeId`: ObjectId $\to$ `programmes`
- `isActive`: Boolean
- **Index**: Compound `{ programmeId: 1, name: 1 }` (Unique)

#### 9. `semesters`
- `_id`: ObjectId
- `academicYearId`: ObjectId $\to$ `academicYears`
- `semesterNumber`: Number (1..8)
- `name`: String (e.g., `Semester 1`)
- `startDate`: Date
- `endDate`: Date
- `isActive`: Boolean
- **Index**: Compound `{ academicYearId: 1, semesterNumber: 1 }` (Unique)

#### 10. `sections`
- `_id`: ObjectId
- `batchId`: ObjectId $\to$ `batches`
- `name`: String (e.g., `A`, `B`, `C`)
- `isActive`: Boolean
- **Index**: Compound `{ batchId: 1, name: 1 }` (Unique)

#### 11. `students`
- `_id`: ObjectId
- `applicationId`: String (Unique, Indexed)
- `registerNo`: String (Unique, Indexed, Auto-sequential: `PRG-BATCH-SEC-0001`)
- `fullName`: String
- `gender`: String
- `contactNo`: String
- `parentEmail`: String
- `parentContactNo`: String
- `institutionName`: String
- `courseName`: String
- `schoolLastStudied`: String
- `status`: String (`ACTIVE`, `INACTIVE`, `LONG_ABSENT`, `DISCONTINUED`)
- `programmeId`: ObjectId $\to$ `programmes`
- `batchId`: ObjectId $\to$ `batches`
- `sectionId`: ObjectId $\to$ `sections`
- **Index**: `{ registerNo: 1 }` (Unique), `{ applicationId: 1 }` (Unique), `{ programmeId: 1, batchId: 1, sectionId: 1 }`

---

### 2.3 Calendar, Schedules & Day Orders

#### 12. `holidays`
- `_id`: ObjectId
- `name`: String
- `date`: Date (Indexed)
- `description`: String
- `isRestricted`: Boolean
- `academicYearId`: ObjectId $\to$ `academicYears`

#### 13. `calendarLevels`
- `_id`: ObjectId
- `code`: String (Unique)
- `name`: String
- `session`: String (`ODD`, `EVEN`, `ANNUAL`)
- `startDate`: Date
- `endDate`: Date
- `noOfWorkingDays`: Number (Default: 90)
- `noOfWorkingHours`: Number (Default: 8)
- `workingDaysPerWeek`: Number (Default: 5)

#### 14. `holidayMappings`
- `_id`: ObjectId
- `holidayId`: ObjectId $\to$ `holidays`
- `date`: Date
- `calendarLevelId`: ObjectId $\to$ `calendarLevels`
- `isNonWorking`: Boolean (Default: true)
- **Index**: `{ holidayId: 1, date: 1 }`

#### 15. `calendarMappings`
- `_id`: ObjectId
- `calendarLevelId`: ObjectId $\to$ `calendarLevels`
- `programmeId`: ObjectId $\to$ `programmes`
- **Index**: `{ calendarLevelId: 1, programmeId: 1 }` (Unique)

#### 16. `hourMappings`
- `_id`: ObjectId
- `calendarLevelId`: ObjectId $\to$ `calendarLevels`
- `hourNumber`: Number (1..8)
- `name`: String (e.g., `Hour 1`, `Hour 2`)
- `startTime`: String (`09:00`)
- `endTime`: String (`10:00`)
- `sessionType`: String (`FN`, `AN`)
- **Index**: `{ calendarLevelId: 1, hourNumber: 1 }` (Unique)

#### 17. `activities`
- `_id`: ObjectId
- `name`: String (Unique)
- `code`: String
- `description`: String

#### 18. `subActivities`
- `_id`: ObjectId
- `activityId`: ObjectId $\to$ `activities`
- `name`: String
- `description`: String
- **Index**: `{ activityId: 1, name: 1 }`

#### 19. `nonWorkingDays`
- `_id`: ObjectId
- `calendarLevelId`: ObjectId $\to$ `calendarLevels`
- `date`: Date (Indexed)
- `reason`: String
- `isHoliday`: Boolean

#### 20. `dayOrders`
- `_id`: ObjectId
- `semesterId`: ObjectId $\to$ `semesters`
- `date`: Date (Indexed)
- `dayOrderNumber`: Number (1..6)
- `isNonWorking`: Boolean (Default: false)
- `activityId`: ObjectId $\to$ `activities`
- `subActivityId`: ObjectId $\to$ `subActivities`
- **Index**: Compound `{ semesterId: 1, date: 1 }` (Unique)

---

### 2.4 Attendance, Leaves & Approvals

#### 21. `attendance`
- `_id`: ObjectId
- `programmeId`: ObjectId $\to$ `programmes`
- `batchId`: ObjectId $\to$ `batches`
- `sectionId`: ObjectId $\to$ `sections`
- `date`: Date (Indexed)
- `hour`: Number (1..8)
- `dayOrder`: Number (1..6)
- `markedById`: ObjectId $\to$ `users`
- `status`: String (`SUBMITTED`, `LOCKED`, `AMENDED`)
- `details`: Array of embedded sub-documents:
  - `studentId`: ObjectId $\to$ `students`
  - `status`: String (`PRESENT`, `ABSENT`)
  - `remarks`: String
- **Index**: Compound `{ programmeId: 1, batchId: 1, sectionId: 1, date: 1, hour: 1 }` (Unique)
- **Index**: `{ 'details.studentId': 1 }`

#### 22. `mlOdRecords`
- `_id`: ObjectId
- `studentId`: ObjectId $\to$ `students`
- `type`: String (`ML`, `OD`)
- `fromDate`: Date
- `toDate`: Date
- `noOfDays`: Number
- `session`: String (`FULL`, `FN`, `AN`)
  - **Rule**: If `noOfDays >= 1` $\to$ locked to `FULL`.
  - **Rule**: If `noOfDays == 0.5` $\to$ `FN` or `AN`.
- `reason`: String
- `documentUrl`: String (Optional)
- `status`: String (`PENDING`, `APPROVED`, `REJECTED`)
- `approvedById`: ObjectId $\to$ `users`
- **Index**: `{ studentId: 1, fromDate: 1, toDate: 1 }`

#### 23. `longAbsentRecords`
- `_id`: ObjectId
- `studentId`: ObjectId $\to$ `students`
- `date`: Date
- `remark`: String
- `markedById`: ObjectId $\to$ `users`
- `status`: String (`OPEN`, `RESOLVED`)
- **Index**: `{ studentId: 1, date: 1 }`

#### 24. `boostupRequests`
- `_id`: ObjectId
- `studentId`: ObjectId $\to$ `students`
- `proformaId`: ObjectId
- `currentPercentage`: Number
- `requestedPercentage`: Number
- `reason`: String
- `status`: String (`PENDING`, `APPROVED`, `CANCELLED`)
- `requestedById`: ObjectId $\to$ `users`
- `reviewedById`: ObjectId $\to$ `users`
- `reviewRemarks`: String
- `reviewedAt`: Date
- **Index**: `{ studentId: 1, status: 1 }`

#### 25. `notifications`
- `_id`: ObjectId
- `userId`: ObjectId $\to$ `users`
- `title`: String
- `message`: String
- `type`: String (`INFO`, `WARNING`, `ALERT`, `SUCCESS`)
- `linkUrl`: String
- `isRead`: Boolean (Default: false)
- **Index**: `{ userId: 1, isRead: 1 }`

#### 26. `auditLogs`
- `_id`: ObjectId
- `userId`: ObjectId $\to$ `users` (Optional)
- `action`: String
- `module`: String
- `entityId`: String
- `oldValue`: String
- `newValue`: String
- `ipAddress`: String
- `timestamp`: Date (Default: `Date.now`)
- **Index**: `{ module: 1, timestamp: -1 }`, `{ userId: 1 }`

