import { Router } from 'express';
import {
  getScheduledReports,
  createScheduledReport,
  deleteScheduledReport,
  runScheduledReportNow,
} from '../controllers/scheduler.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

router.get('/', requirePermission('REPORTS', 'view'), getScheduledReports);
router.post('/', requirePermission('REPORTS', 'create'), createScheduledReport);
router.delete('/:id', requirePermission('REPORTS', 'delete'), deleteScheduledReport);
router.post('/:id/run-now', requirePermission('REPORTS', 'create'), runScheduledReportNow);

export default router;
