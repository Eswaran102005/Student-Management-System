# ROLE_PERMISSION_AUDIT.md — Role & Backend Authorization Audit

| Role | Dashboard & Navigation | Backend Enforcement Verified | Status |
| :--- | :--- | :--- | :---: |
| **Super Admin** | Full access across all 18 modules & Institutional Command Dashboard | Exclusive `Admin`/`Super Admin` provisioning & modification authority | **PASS** |
| **Admin** | Institutional Command Dashboard + all 18 seeded modules | Blocked from creating/modifying `Admin`/`Super Admin` (`403`) & self-modification | **FIXED** |
| **Principal** | Principal Executive Dashboard + `BOOST_UP:approve`, `WORKFLOWS:approve`, `REPORTS`, `ANALYTICS`, `AUDIT_LOGS` | Enforced `BOOST_UP:approve` & `WORKFLOWS:approve`; blocked from master/boost-up deletion | **PASS** |
| **HOD** | Department Attendance Dashboard + department-scoped metrics | `resolveUserScope` + `enforceDepartmentScope` isolate reports & messaging recipients | **PASS** |
| **Faculty / Staff** | Faculty & Classroom Dashboard + assigned attendance, ML/OD, Long Absent, Boost-Up submit, `GET /substitutes` | Blocked (`403`) from `BOOST_UP:approve`, `USER_RIGHTS`, and Admin routes | **FIXED** |
| **Student** | Student Portal (`/portal`) via `RoleHomeElement` + personal attendance, calendar, leave apply, messaging | `enforceStudentOwnership` blocks other students' `/portal/:id`, `/student-360/:id*`, `/leaves/apply`, `/leaves/search-student`, `/workflows/substitutes`, `/admin/invitations` (`403`) | **FIXED** |

