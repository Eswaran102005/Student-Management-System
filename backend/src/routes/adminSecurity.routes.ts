import { Router } from 'express';
import {
  getPendingStudentRegistrations,
  reviewStudentRegistration,
} from '../controllers/studentRegistration.controller';
import {
  createStaffInvitation,
  listStaffInvitations,
  revokeStaffInvitation,
} from '../controllers/staffInvitation.controller';
import {
  adminListAllSessions,
  adminRevokeAnySession,
} from '../controllers/session.controller';
import {
  getSecurityDashboardMetrics,
  listAuditLogs,
  manageUserAccountSecurity,
} from '../controllers/securityAudit.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission, requireRoles } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// ----------------------------------------------------
// 1. STUDENT REGISTRATION APPROVAL WORKFLOW
// ----------------------------------------------------
router.get(
  '/students/registrations/pending',
  requirePermission('STUDENT_REGISTRATION', 'view'),
  getPendingStudentRegistrations
);
router.post(
  '/students/registrations/:id/review',
  requirePermission('STUDENT_REGISTRATION', 'approve'),
  reviewStudentRegistration
);

// ----------------------------------------------------
// 2. AUTHORIZED STAFF INVITATION WORKFLOW
// ----------------------------------------------------
router.post(
  '/invitations',
  requirePermission('USER_RIGHTS', 'create'),
  createStaffInvitation
);
router.get(
  '/invitations',
  requirePermission('USER_RIGHTS', 'view'),
  listStaffInvitations
);
router.post(
  '/invitations/:id/revoke',
  requirePermission('USER_RIGHTS', 'delete'),
  revokeStaffInvitation
);
router.delete(
  '/invitations/:id',
  requirePermission('USER_RIGHTS', 'delete'),
  revokeStaffInvitation
);

// ----------------------------------------------------
// 3. ENTERPRISE SESSION OVERSIGHT
// ----------------------------------------------------
router.get(
  '/sessions',
  requireRoles('Super Admin', 'Admin', 'Principal'),
  adminListAllSessions
);
router.delete(
  '/sessions/:id',
  requireRoles('Super Admin', 'Admin'),
  adminRevokeAnySession
);

// ----------------------------------------------------
// 4. SECURITY AUDIT & METRICS DASHBOARD
// ----------------------------------------------------
router.get(
  '/security/metrics',
  requireRoles('Super Admin', 'Admin', 'Principal', 'Management'),
  getSecurityDashboardMetrics
);
router.get(
  '/security/audit-logs',
  requirePermission('AUDIT_LOGS', 'view'),
  listAuditLogs
);
router.post(
  '/security/users/:userId/action',
  requireRoles('Super Admin', 'Admin'),
  manageUserAccountSecurity
);

export default router;
