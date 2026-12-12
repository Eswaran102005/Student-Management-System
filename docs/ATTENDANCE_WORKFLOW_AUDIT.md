# ATTENDANCE_WORKFLOW_AUDIT.md — Academic, Calendar, Attendance, ML/OD, Reports & Boost-Up

Validates Workflows C–G & I end-to-end against `backend/src/**`, `frontend/src/**`, and Vitest integration suites.

| Workflow Stage | Verified Rules & Implementation | Test Evidence | Status |
| :--- | :--- | :--- | :---: |
| **Academic Setup & Cascading** | `Department -> Programme -> Batch -> Section` validated on backend (`validateAcademicHierarchy`); invalid mismatches return `400`. `MastersPage` supports create/edit/toggle/search/filter. | `masters.test.ts` (8/8), `cascading_provisioning.test.ts` (17/17) | **FIXED** |
| **Calendar & Day Orders** | Holidays, Calendar Levels, Hours, Activities, Non-Working Days, `GET /calendar/day-orders`, Month Preview Grid synced. | `calendar.test.ts` (8/8) | **FIXED** |
| **Working Day & Date Guards** | Future dates and dates before active semester start blocked (`400`); Holidays, `NonWorkingDay`, and `DayOrderAllocation.isWorking === false` return `isNonWorkingDay: true` & block save across UTC/local midnight. | `attendance.test.ts` (7/7) | **FIXED** |
| **Atomic Attendance Save & Audit** | `AttendanceRepository.saveOrUpdateAttendance` executes inside `prisma.$transaction`, validates section membership, deduplicates payload, and logs `AttendanceAudit` diffs. | `attendance.test.ts` (7/7), `e2e_workflow.test.ts` (8/8) | **FIXED** |
| **Locked Hour Correction & Substitutes** | Locked headers require `CorrectionRequest` + `WORKFLOWS:approve` (`$transaction`); Substitute conflict returns `409`; `GET /substitutes` requires `ATTENDANCE:view` (allows Staff, blocks Student `403`). | `workflows_portal.test.ts` (10/10) | **FIXED** |
| **ML / OD & Long Absent** | `0.5` day requires `FN`/`AN` (`400` otherwise); date/session overlap returns `409`; `PUT/DELETE /mlod/:id` wired; Long Absent guards against future/present/MLOD conflicts & dispatches notifications. | `leaves.test.ts` (9/9), `comprehensive_audit_regression.test.ts` | **FIXED** |
| **Reports & Exports (PDF/Excel)** | Daily (integrates ML/OD hours), Monthly, Semester, Boost-Up reports; department-scoped; fixed >26 Excel columns (`AA+`) and authenticated Blob exports. | `reports.test.ts` (10/10) | **FIXED** |
| **Boost-Up & Principal Review** | Preserves `Proforma` DB rules (`PROFORMA_A` 75–100%, `PROFORMA_B` 65–74.99%, `PROFORMA_C` 0–64.99%); `BOOST_UP:approve` enforced; blocks `DISCONTINUED`/`INACTIVE`; creates `AuditLog` & notifies requester/student. | `boostup.test.ts` (9/9), `e2e_workflow.test.ts` (8/8) | **FIXED** |

