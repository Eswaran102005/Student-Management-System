import { Router } from 'express';
import {
  searchStudent,
  createMLOD,
  updateMLOD,
  deleteMLOD,
  getStudentMLOD,
  createLongAbsent,
  getStudentLongAbsent,
} from '../controllers/leaves.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// Student search for leave modules
router.get('/search-student', searchStudent);

// ML / OD endpoints
router.post('/mlod', requirePermission('ML_OD', 'create'), createMLOD);
router.put('/mlod/:id', requirePermission('ML_OD', 'edit'), updateMLOD);
router.delete('/mlod/:id', requirePermission('ML_OD', 'delete'), deleteMLOD);
router.get('/mlod/student/:studentId', requirePermission('ML_OD', 'view'), getStudentMLOD);

// Long Absent endpoints
router.post('/long-absent', requirePermission('LONG_ABSENT', 'create'), createLongAbsent);
router.get('/long-absent/student/:studentId', requirePermission('LONG_ABSENT', 'view'), getStudentLongAbsent);

export default router;
