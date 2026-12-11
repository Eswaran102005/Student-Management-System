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
import { resolveUserScope, enforceStudentOwnership } from '../middlewares/scopeAuth';

const router = Router();

router.use(authenticateToken);

// 1. Correction Requests
router.post('/corrections', requirePermission('ATTENDANCE', 'create'), submitCorrectionRequest);
router.get('/corrections', requirePermission('WORKFLOWS', 'view'), getCorrectionRequests);
router.patch('/corrections/:id/review', requirePermission('WORKFLOWS', 'approve'), reviewCorrectionRequest);

// 2. Substitute Staff
router.post('/substitutes', requirePermission('MASTERS', 'create'), assignSubstitute);
router.get('/substitutes', requirePermission('ATTENDANCE', 'view'), getSubstitutes);
router.delete('/substitutes/:id', requirePermission('MASTERS', 'delete'), deleteSubstitute);

// 3. Student Portal & Leave Requests (enforces student ownership / parental isolation)
router.post('/leaves/apply', resolveUserScope, enforceStudentOwnership, submitLeaveRequest);
router.get('/leaves/inbox', requirePermission('ML_OD', 'view'), getLeaveRequests);
router.patch('/leaves/:id/review', requirePermission('ML_OD', 'approve'), reviewLeaveRequest);
router.get('/portal/me', resolveUserScope, getStudentPortalData);
router.get('/portal/:studentId', resolveUserScope, enforceStudentOwnership, getStudentPortalData);

export default router;
