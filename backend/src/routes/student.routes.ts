import { Router } from 'express';
import {
  listStudents,
  createStudent,
  getNextRegNoPreview,
  updateStudentStatus,
} from '../controllers/student.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// Student registration and preview endpoints
router.get('/', requirePermission('STUDENT_REGISTRATION', 'view'), listStudents);
router.get('/next-reg-no', requirePermission('STUDENT_REGISTRATION', 'view'), getNextRegNoPreview);
router.get('/preview-reg-no', requirePermission('STUDENT_REGISTRATION', 'view'), getNextRegNoPreview);
router.post('/', requirePermission('STUDENT_REGISTRATION', 'create'), createStudent);
router.put('/:id/status', requirePermission('STUDENT_REGISTRATION', 'edit'), updateStudentStatus);
router.patch('/:id/status', requirePermission('STUDENT_REGISTRATION', 'edit'), updateStudentStatus);

export default router;
