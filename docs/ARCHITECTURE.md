# System Architecture & Codebase Refactoring Audit

## Master Transformation Report: Student Management & Attendance System

---

## 1. Existing System Audit (Phase 1)

Every module in the codebase was inspected and classified according to functionality, UI, code structure, and dependencies.

| Module | Location | Current State | Classification | Action Plan |
|---|---|---|---|---|
| **Auth** | `client/src/pages/auth/` | Works, but generic UI | **REFACTOR & REDESIGN** | Redesign with Deep Burgundy aesthetics, Crimson Flow animations, move to `features/auth/` |
| **User Rights & RBAC** | `client/src/pages/admin/UserRightsPage.tsx` | Works (Matrix, Roles, Modules, Users) | **REFACTOR & REDESIGN** | Rebuild into `features/user-rights/` with clean tabs and tag editor |
| **Dashboard** | `client/src/pages/dashboard/DashboardPage.tsx` | Functional cascade & hour cards | **REDESIGN & REFACTOR** | Rebuild with asymmetric grid composition, quick actions, and move to `features/dashboard/` |
| **Student Registration** | `client/src/pages/students/` | Auto-sequential Reg No generator works | **REFACTOR & REDESIGN** | Reorganize into `features/students/` with modern cards & directory table |
| **Attendance Marking** | `client/src/pages/dashboard/` (embedded sheet) | P/A marking with audit log works | **REFACTOR & REDESIGN** | Extract into dedicated `features/attendance/` with liquid morph toggle |
| **ML / OD** | `client/src/pages/leaves/MLODPage.tsx` | Session rules (2d FULL, 0.5d FN/AN) work | **REFACTOR & REDESIGN** | Move to `features/ml-od/` with student search card & status indicators |
| **Long Absent** | `client/src/pages/leaves/LongAbsentPage.tsx` | Date picker & remark works | **REFACTOR & REDESIGN** | Move to `features/long-absent/` with history drawer |
| **Reports Engine** | `client/src/pages/reports/ReportsPage.tsx` | Daily, Month, Semester, Boost Up with PDF/Excel | **REFACTOR & REDESIGN** | Move to `features/reports/` with warning banners & filters |
| **Boost-Up Approvals** | `client/src/pages/approvals/` | Principal approval / cancel flow works | **REFACTOR & REDESIGN** | Move to `features/approvals/` with status chips & eligibility badges |
| **Calendar Module** | `client/src/pages/calendar/CalendarPage.tsx` | 12 features & day order generation | **REFACTOR & REDESIGN** | Move to `features/calendar/` with month grid & activity splits |
| **Master Screens** | `client/src/pages/masters/MastersPage.tsx` | Academic Year, Course, Batch, Semester, Section | **REFACTOR & REDESIGN** | Move to `features/masters/` with cascading previews |
| **Navigation & Layout** | `client/src/components/layout/` | Functional desktop & mobile layout | **REDESIGN** | Redesign into Deep Burgundy enterprise sidebar, topbar with academic year & mobile dock |
| **Backend & Mongoose** | `server/src/` | Express + Mongoose + Swagger docs | **KEEP & REFACTOR** | Organize into modular routes and controllers with full type safety |
| **MongoDB Atlas** | Cloud cluster (`eduattend`) | 763 live documents across 26 collections | **KEEP** | Preserve all connection strings, collections, and records intact |

---

## 2. Target Folder Structure Mapping (Phase 2)

```
client/src/
├── app/
│   ├── layouts/                               # Enterprise Shell & Page Layouts
│   ├── providers/                             # Auth, Theme, Language Providers
│   └── router/                                # Route definitions
├── assets/
│   ├── icons/
│   └── images/
├── components/
│   ├── common/                                # Badge, Button, Input, Modal, Dropdown
│   ├── feedback/                              # Skeleton, Toast, Empty States
│   ├── forms/                                 # Cascading Selects, Date Pickers
│   ├── layout/                                # Sidebar, Topbar, MobileBottomNav
│   └── tables/                                # Data Tables with Sticky Headers
├── features/
│   ├── approvals/                             # Boost-Up & Workflow approvals
│   ├── attendance/                            # Hour Cards & Liquid Morph marking
│   ├── auth/                                  # Login, Password Reset, Credentials
│   ├── calendar/                              # Day Orders, Holidays, Hours, Activities
│   ├── dashboard/                             # Asymmetric Grid Dashboard
│   ├── long-absent/                           # Long Absent Tracking
│   ├── masters/                               # Academic Year, Programme, Batch, Semester, Section
│   ├── ml-od/                                 # Medical Leave & On Duty
│   ├── reports/                               # Daily, Month, Semester & Boost-Up exports
│   ├── settings/                              # Feature Flags & System Config
│   ├── students/                              # Registration, Sequential Reg No, Directory
│   └── user-rights/                           # Modules, Roles, RBAC Matrix & User Assignment
├── hooks/                                     # Custom hooks & keyboard shortcuts
├── services/                                  # Axios API client & Offline Sync Queue
├── styles/                                    # Burgundy tokens & Crimson Flow CSS
└── App.tsx                                    # Application entry
```

