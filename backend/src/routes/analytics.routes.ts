import { Router } from 'express';
import {
  getKPIs,
  getTrendData,
  getHeatmapAndProgrammes,
  getAtRiskStudents,
  calculateAttendanceAdvice,
  generateInsights,
  getStudentProfile360,
  downloadAttendanceCertificate,
} from '../controllers/analytics.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// 1. Principal & Admin Analytics
router.get('/kpis', requirePermission('ANALYTICS', 'view'), getKPIs);
router.get('/trend', requirePermission('ANALYTICS', 'view'), getTrendData);
router.get('/heatmap', requirePermission('ANALYTICS', 'view'), getHeatmapAndProgrammes);
router.get('/insights', requirePermission('ANALYTICS', 'view'), generateInsights);

// 2. Early Warning & Calculator
router.get('/at-risk', requirePermission('ANALYTICS', 'view'), getAtRiskStudents);
router.get('/calculator', calculateAttendanceAdvice); // Accessible to all authenticated users

// 3. Student Profile 360 & Certificate
router.get('/student-360/:id', getStudentProfile360);
router.get('/student-360/:id/certificate', downloadAttendanceCertificate);

export default router;
