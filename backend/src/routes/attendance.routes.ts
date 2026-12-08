import { Router } from 'express';
import {
  getHoursStatus,
  getSessionStudents,
  saveAttendance,
  getAttendanceAuditHistory,
} from '../controllers/attendance.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

// All attendance routes require authentication
router.use(authenticateToken);

router.get('/hours-status', requirePermission('DASHBOARD', 'view'), getHoursStatus);
router.get('/session-students', requirePermission('ATTENDANCE', 'view'), getSessionStudents);
router.post('/save', requirePermission('ATTENDANCE', 'create'), saveAttendance);
router.get('/audits/:headerId', requirePermission('ATTENDANCE', 'view'), getAttendanceAuditHistory);

export default router;
