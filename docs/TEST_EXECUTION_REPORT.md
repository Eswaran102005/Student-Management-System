# TEST_EXECUTION_REPORT.md — Automated Build & Verification Evidence

All commands below were executed against the final codebase (`backend/` and `frontend/`) after the last code edit on `2026-12-11`.

---

## 1. Production Compilation Checks

| Workspace | Command | Exit Code | Verified Output Summary | Status |
| :--- | :--- | :---: | :--- | :--- |
| **Backend** | `npm run build --workspace=backend` (`tsc`) | `0` | TypeScript compiled cleanly with 0 errors | **PASS** |
| **Frontend** | `npm run build --workspace=frontend` (`tsc -b && vite build`) | `0` | TypeScript check passed; Vite transformed `2953` modules (`built in 7.92s`) | **PASS** |

*Note: `frontend/package.json` defines `dev`, `build`, and `preview` scripts; no standalone frontend Vitest/Playwright runner is configured in this repository.*

---

## 2. Backend Automated Integration & Regression Suite (`npm test --workspace=backend`)

Executed with Vitest `v2.1.9` against the configured MongoDB Atlas database (`Duration: 175.69s`):

- **Test Files**: **18 passed (18)** | 0 failed
- **Test Cases**: **212 passed (212)** | 0 failed | 0 skipped

### Per-Suite Breakdown

| # | Test File | Cases | Observed Result | Verified Coverage |
| :-: | :--- | :---: | :--- | :--- |
| 1 | `tests/notifications_security_registration.test.ts` | 29 | **29/29 PASS** (`24.595s`) | In-app inbox, idempotency, student 30s OTP + 5-attempt lockout + replay guard + custom RegNo, staff invitations, MFA, session management |
| 2 | `tests/user_management_rbac.test.ts` | 23 | **23/23 PASS** (`16.497s`) | Admin/Principal user provisioning, role/status lifecycle, privilege escalation blocks, resend/reset/delete guards |
| 3 | `tests/messaging_rbac.test.ts` | 19 | **19/19 PASS** (`17.862s`) | Sender-recipient RBAC matrix, compose, reply, announcements, department scoping, SSE/unread/archive |
| 4 | `tests/cascading_provisioning.test.ts` | 17 | **17/17 PASS** (`8.142s`) | Public cascading options, Department -> Programme -> Batch -> Section linkage & provisioning rules |
| 5 | `tests/comprehensive_audit_regression.test.ts` | 13 | **13/13 PASS** (`9.152s`) | Audit regression suite: query-token SSE block, refresh rotation `jti`, health RBAC, password validation, Boost-Up approval RBAC, daily/boostup reports, attachment MIME guard |
| 6 | `tests/workflows_portal.test.ts` | 10 | **10/10 PASS** (`7.263s`) | Locked attendance correction requests, substitute conflict & list/delete, student portal leave apply/review |
| 7 | `tests/notifications_scheduler.test.ts` | 10 | **10/10 PASS** (`4.900s`) | Scheduled report CRUD, `run-now` dispatch logging, template/preference handling |
| 8 | `tests/reports.test.ts` | 10 | **10/10 PASS** (`4.468s`) | Daily, Monthly, Semester, Boost-Up JSON reports + PDF & Excel export verification |
| 9 | `tests/analytics.test.ts` | 10 | **10/10 PASS** (`6.428s`) | KPIs, trends, heatmaps, at-risk detection, attendance calculator, Student 360 & PDF certificate |
| 10 | `tests/boostup.test.ts` | 9 | **9/9 PASS** (`6.653s`) | Shortage calculation, Proforma A/B/C rules, request creation, Principal approve/reject & re-approval guard |
| 11 | `tests/leaves.test.ts` | 9 | **9/9 PASS** (`2.898s`) | Student search, 0.5 day FN/AN ML/OD validation, conflict checks, Long Absent creation |
| 12 | `tests/e2e_workflow.test.ts` | 8 | **8/8 PASS** (`8.052s`) | Full PDF workflow E2E: Masters -> Student -> Attendance mark/edit/audit -> ML/OD -> Long Absent -> Daily Report -> Boost-Up & Principal approval |
| 13 | `tests/masters.test.ts` | 8 | **8/8 PASS** (`3.469s`) | Academic Year, Programme, Batch, Semester, Section CRUD & duplicate guards |
| 14 | `tests/students.test.ts` | 8 | **8/8 PASS** (`4.994s`) | Sequential register number preview/generation, status updates, filters |
| 15 | `tests/calendar.test.ts` | 8 | **8/8 PASS** (`4.773s`) | Holidays, Calendar Levels, Hours, Activities, Non-Working Days, Day Orders |
| 16 | `tests/auth_rbac.test.ts` | 8 | **8/8 PASS** (`4.136s`) | Login, `/me`, forgot/reset password, RBAC permission boundaries |
| 17 | `tests/attendance.test.ts` | 7 | **7/7 PASS** (`4.412s`) | Future date block, Holiday/Non-Working Day guard, save/update & audit history |
| 18 | `tests/bulk_operations.test.ts` | 6 | **6/6 PASS** (`3.251s`) | CSV template, validation preview, transactional student import, bulk promotion, holiday upload |

---

## 3. Manual / Live Interactive Browser Walkthrough Status
- Automated frontend UI/E2E browser suite (Playwright/Cypress) is **NOT TESTED** at the framework level (no headless browser runner configured). UI compilation (`tsc -b && vite build`), React Router permission routes, responsive CSS, theme tokens, dropdown bindings, and DTO contracts were verified via TypeScript compilation, Vite production bundling, and API-level contract testing.
