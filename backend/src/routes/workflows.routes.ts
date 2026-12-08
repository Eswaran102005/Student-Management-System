import { Router } from 'express';
import {
  submitCorrectionRequest,
  getCorrectionRequests,
  reviewCorrectionRequest,
  assignSubstitute,
  getSubstitutes,
  deleteSubstitute,
  submitLeaveRequest,
  getLeaveRequests,
  reviewLeaveRequest,
  getStudentPortalData,
} from '../controllers/workflows.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// 1. Correction Requests
router.post('/corrections', requirePermission('ATTENDANCE', 'create'), submitCorrectionRequest);
router.get('/corrections', requirePermission('WORKFLOWS', 'view'), getCorrectionRequests);
router.patch('/corrections/:id/review', requirePermission('WORKFLOWS', 'approve'), reviewCorrectionRequest);

// 2. Substitute Staff
router.post('/substitutes', requirePermission('MASTERS', 'create'), assignSubstitute);
router.get('/substitutes', getSubstitutes);
router.delete('/substitutes/:id', requirePermission('MASTERS', 'delete'), deleteSubstitute);

// 3. Student Portal & Leave Requests
router.post('/leaves/apply', submitLeaveRequest);
router.get('/leaves/inbox', requirePermission('ML_OD', 'view'), getLeaveRequests);
router.patch('/leaves/:id/review', requirePermission('ML_OD', 'approve'), reviewLeaveRequest);
router.get('/portal/:studentId', getStudentPortalData);

export default router;
