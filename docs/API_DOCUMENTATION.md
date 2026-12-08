# REST API Documentation

## Base URL
- **Local API**: `http://localhost:5001/api/v1` (with alias `http://localhost:5001/api`)
- **Interactive Swagger UI**: [http://localhost:5001/api-docs](http://localhost:5001/api-docs)

---

## 1. Authentication & Security

All protected endpoints require an `Authorization: Bearer <JWT_ACCESS_TOKEN>` header.

### 1.1 POST `/api/v1/auth/login`
Authenticates a user with email and password.
- **Request Body**:
  ```json
  {
    "email": "admin@eduattend.edu",
    "password": "Password123!"
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "user": {
        "id": "...",
        "email": "admin@eduattend.edu",
        "fullName": "Dr. Arthur Vance (Admin)",
        "role": "Admin",
        "permissions": { ... }
      },
      "accessToken": "eyJhbG...",
      "refreshToken": "eyJhbG..."
    }
  }
  ```

### 1.2 POST `/api/v1/auth/refresh`
Refreshes an expired access token using the refresh token.
- **Request Body**: `{ "refreshToken": "..." }`
- **Response**: `{ "success": true, "data": { "accessToken": "..." } }`

### 1.3 POST `/api/v1/auth/forgot-password`
Generates a tokenized reset link sent via Nodemailer.
- **Request Body**: `{ "email": "staff1@eduattend.edu" }`

### 1.4 POST `/api/v1/auth/reset-password`
Sets a new password using a valid reset token.
- **Request Body**: `{ "token": "...", "password": "NewPassword123!" }`

### 1.5 POST `/api/v1/auth/change-password`
Changes password for an authenticated session.
- **Request Body**: `{ "oldPassword": "...", "newPassword": "..." }`

---

## 2. User Rights & RBAC

- `GET /api/v1/rbac/modules` — List active modules with menu orders and permissions.
- `POST /api/v1/rbac/modules` — Create module (Admin).
- `GET /api/v1/rbac/roles` — List user roles.
- `POST /api/v1/rbac/roles` — Create custom role.
- `GET /api/v1/rbac/permissions/:roleId` — Get permission matrix for a role.
- `PUT /api/v1/rbac/permissions/:roleId` — Update permission flags (`canView`, `canCreate`, `canEdit`, `canDelete`, `canExport`, `canApprove`, `otherRights`).
- `GET /api/v1/rbac/users` — List all registered system users.
- `POST /api/v1/rbac/users` — Create user and assign role.

---

## 3. Master Data & Cascading Endpoints

### 3.1 GET `/api/v1/masters/cascade`
Cascading dropdown loader for Programme $\to$ Batch $\to$ Section.
- **Query Params**:
  - `programmeId` (optional): If provided, returns batches for that programme.
  - `batchId` (optional): If provided, returns sections for that batch.
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "programmes": [{ "id": "...", "code": "BCA", "name": "Bachelor of Computer Applications" }],
      "batches": [{ "id": "...", "name": "2024-2027" }],
      "sections": [{ "id": "...", "name": "A" }, { "id": "...", "name": "B" }]
    }
  }
  ```

### 3.2 CRUD Masters
- `/api/v1/masters/academic-years` — Academic Years (e.g., 2024–2025).
- `/api/v1/masters/programmes` — Programmes / Degrees.
- `/api/v1/masters/batches` — Cohort Batches (tied to Programme).
- `/api/v1/masters/semesters` — Semesters (strictly tied to Academic Year).
- `/api/v1/masters/sections` — Sections (tied to Batch).

---

## 4. Student Registration

### 4.1 GET `/api/v1/students/next-reg-no` (or `/preview-reg-no`)
Generates the next sequential registration number preview based on selections.
- **Query Params**: `programmeId`, `batchId`, `sectionId`.
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "nextRegisterNo": "BCA-2024-A-0029",
      "prefix": "BCA-2024-A",
      "sequence": 29
    }
  }
  ```

### 4.2 POST `/api/v1/students`
Registers a new student and assigns unique Register Number.
- **Request Body**:
  ```json
  {
    "applicationId": "APP2026-099",
    "fullName": "Siddharth Menon",
    "contactNo": "+91 9876543210",
    "institutionName": "Apex Institute of Technology & Science",
    "courseName": "Bachelor of Computer Applications",
    "programmeId": "...",
    "batchId": "...",
    "sectionId": "..."
  }
  ```

---

## 5. Daily Hour Attendance & Auditing

### 5.1 GET `/api/v1/attendance/hours-status`
Returns status of all hours for the selected date, day order, and holiday status.
- **Query Params**: `programmeId`, `batchId`, `sectionId`, `date`.
- **Response**:
  ```json
  {
    "success": true,
    "data": {
      "date": "2026-10-14",
      "dayOrder": 3,
      "isNonWorkingDay": false,
      "nonWorkingReason": null,
      "hours": [
        {
          "hourNumber": 1,
          "name": "Hour 1",
          "startTime": "09:00",
          "endTime": "10:00",
          "sessionType": "FN",
          "isMarked": true,
          "presentCount": 25,
          "absentCount": 2,
          "totalStudents": 27
        }
      ]
    }
  }
  ```

### 5.2 POST `/api/v1/attendance/save`
Saves or updates hour attendance with full audit trail.
- **Request Body**:
  ```json
  {
    "programmeId": "...",
    "batchId": "...",
    "sectionId": "...",
    "date": "2026-10-14",
    "hour": 1,
    "dayOrder": 3,
    "reason": "Corrected student A status",
    "attendance": [
      { "studentId": "...", "status": "PRESENT" },
      { "studentId": "...", "status": "ABSENT" }
    ]
  }
  ```

---

## 6. ML / OD & Long Absent

### 6.1 POST `/api/v1/leaves/mlod`
Records Medical Leave or On-Duty leave.
- **Validation Rules**:
  - `noOfDays >= 1`: Session must be `FULL`.
  - `noOfDays == 0.5`: Session must be `FN` or `AN`.
- **Request Body**:
  ```json
  {
    "studentId": "...",
    "type": "ML",
    "fromDate": "2026-10-14",
    "toDate": "2026-10-15",
    "noOfDays": 2,
    "session": "FULL",
    "reason": "Dengue treatment recovery"
  }
  ```

### 6.2 POST `/api/v1/leaves/long-absent`
Records a student as Long Absent with remark and date.

---

## 7. Reports & Binary File Exports

All reports support streaming PDF and Excel files:
- `GET /api/v1/reports/export/daily/:format` (format: `pdf` or `excel`)
- `GET /api/v1/reports/export/monthly/:format`
- `GET /api/v1/reports/export/semester/:format`
- `GET /api/v1/reports/export/boost_up/:format`

