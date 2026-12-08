export const MODULE_CODES = {
  DASHBOARD: 'DASHBOARD',
  ATTENDANCE: 'ATTENDANCE',
  ML_OD: 'ML_OD',
  LONG_ABSENT: 'LONG_ABSENT',
  REPORTS: 'REPORTS',
  BOOST_UP: 'BOOST_UP',
  STUDENT_REGISTRATION: 'STUDENT_REGISTRATION',
  CALENDAR: 'CALENDAR',
  MASTERS: 'MASTERS',
  USER_RIGHTS: 'USER_RIGHTS',
  ANALYTICS: 'ANALYTICS',
  NOTIFICATIONS: 'NOTIFICATIONS',
  WORKFLOWS: 'WORKFLOWS',
  BULK_OPERATIONS: 'BULK_OPERATIONS',
  STUDENT_PORTAL: 'STUDENT_PORTAL',
  AUDIT_LOGS: 'AUDIT_LOGS',
  FEATURE_SETTINGS: 'FEATURE_SETTINGS'
} as const;

export const DEFAULT_MODULES = [
  { name: 'Dashboard', code: MODULE_CODES.DASHBOARD, menuOrder: 1, icon: 'LayoutDashboard' },
  { name: 'Attendance Marking', code: MODULE_CODES.ATTENDANCE, menuOrder: 2, icon: 'CheckSquare' },
  { name: 'ML / OD', code: MODULE_CODES.ML_OD, menuOrder: 3, icon: 'Clock' },
  { name: 'Long Absent', code: MODULE_CODES.LONG_ABSENT, menuOrder: 4, icon: 'UserMinus' },
  { name: 'Reports', code: MODULE_CODES.REPORTS, menuOrder: 5, icon: 'FileBarChart' },
  { name: 'Boost Up Approval', code: MODULE_CODES.BOOST_UP, menuOrder: 6, icon: 'TrendingUp' },
  { name: 'Student Registration', code: MODULE_CODES.STUDENT_REGISTRATION, menuOrder: 7, icon: 'UserPlus' },
  { name: 'Calendar Module', code: MODULE_CODES.CALENDAR, menuOrder: 8, icon: 'Calendar' },
  { name: 'Master Screens', code: MODULE_CODES.MASTERS, menuOrder: 9, icon: 'Database' },
  { name: 'User Rights', code: MODULE_CODES.USER_RIGHTS, menuOrder: 10, icon: 'ShieldCheck' },
  { name: 'Smart Analytics', code: MODULE_CODES.ANALYTICS, menuOrder: 11, icon: 'LineChart' },
  { name: 'Notification Center', code: MODULE_CODES.NOTIFICATIONS, menuOrder: 12, icon: 'Bell' },
  { name: 'Workflow Approvals', code: MODULE_CODES.WORKFLOWS, menuOrder: 13, icon: 'GitPullRequest' },
  { name: 'Bulk Operations', code: MODULE_CODES.BULK_OPERATIONS, menuOrder: 14, icon: 'UploadCloud' },
  { name: 'Student Portal', code: MODULE_CODES.STUDENT_PORTAL, menuOrder: 15, icon: 'GraduationCap' },
  { name: 'Audit Logs', code: MODULE_CODES.AUDIT_LOGS, menuOrder: 16, icon: 'History' },
  { name: 'Feature Settings', code: MODULE_CODES.FEATURE_SETTINGS, menuOrder: 17, icon: 'Settings' }
];
