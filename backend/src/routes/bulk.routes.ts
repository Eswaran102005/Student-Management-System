import { Router } from 'express';
import {
  getStudentImportTemplate,
  previewStudentImport,
  confirmStudentImport,
  previewPromotion,
  executePromotion,
  bulkImportHolidays,
} from '../controllers/bulk.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// Template download
router.get('/students/template', getStudentImportTemplate);

// Student Import Wizard APIs
router.post('/students/preview', requirePermission('STUDENT_REGISTRATION', 'create'), previewStudentImport);
router.post('/students/confirm', requirePermission('STUDENT_REGISTRATION', 'create'), confirmStudentImport);

// Promotion APIs
router.get('/promote/preview', requirePermission('STUDENT_REGISTRATION', 'edit'), previewPromotion);
router.post('/promote/confirm', requirePermission('STUDENT_REGISTRATION', 'edit'), executePromotion);

// Bulk Holidays
router.post('/holidays', requirePermission('CALENDAR', 'create'), bulkImportHolidays);

export default router;
