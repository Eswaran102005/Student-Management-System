import { Router } from 'express';
import {
  getDailyReport,
  getMonthlyReport,
  getSemesterReport,
  getBoostUpReport,
  exportReport,
} from '../controllers/reports.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// Reports with RBAC guards
router.get('/daily', requirePermission('REPORTS', 'view'), getDailyReport);
router.get('/monthly', requirePermission('REPORTS', 'view'), getMonthlyReport);
router.get('/semester', requirePermission('REPORTS', 'view'), getSemesterReport);
router.get('/boost-up', requirePermission('BOOST_UP', 'view'), getBoostUpReport);

// Export endpoint (PDF / Excel)
router.get('/export/:type/:format', requirePermission('REPORTS', 'export'), exportReport);

export default router;
