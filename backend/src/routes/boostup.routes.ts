import { Router } from 'express';
import {
  createBoostUpRequest,
  getBoostUpRequests,
  previewStudentBoostUp,
  approveBoostUpRequest,
  rejectBoostUpRequest,
  deleteBoostUpRequest,
} from '../controllers/boostup.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// 1. Staff and Principal: View requests inbox and student boost-up preview
router.get('/requests', requirePermission('BOOST_UP', 'view'), getBoostUpRequests);
router.get('/preview/:studentId', requirePermission('BOOST_UP', 'view'), previewStudentBoostUp);

// 2. Staff: Submit boost-up request
router.post('/request', requirePermission('BOOST_UP', 'create'), createBoostUpRequest);

// 3. Principal / Admin: Approval & Rejection workflow (strictly requires 'approve' right)
router.post('/:id/approve', requirePermission('BOOST_UP', 'approve'), approveBoostUpRequest);
router.post('/:id/reject', requirePermission('BOOST_UP', 'approve'), rejectBoostUpRequest);

// 4. Delete request
router.delete('/:id', requirePermission('BOOST_UP', 'delete'), deleteBoostUpRequest);

export default router;
