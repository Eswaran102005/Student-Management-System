import { Router } from 'express';
import {
  listAcademicYears,
  createAcademicYear,
  updateAcademicYear,
  listProgrammes,
  createProgramme,
  updateProgramme,
  listBatches,
  createBatch,
  updateBatch,
  listSemesters,
  createSemester,
  updateSemester,
  listSections,
  createSection,
  updateSection,
  getCascadingOptions,
  listDepartments,
} from '../controllers/master.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

// Public endpoints for cascading dropdown options & departments (accessible for self-registration, public admissions)
router.get('/cascade', getCascadingOptions);
router.get('/cascading', getCascadingOptions);
router.get('/departments', listDepartments);

// Authentication required for all administrative master management endpoints
router.use(authenticateToken);

// Academic Years
router.get('/academic-years', requirePermission('MASTERS', 'view'), listAcademicYears);
router.post('/academic-years', requirePermission('MASTERS', 'create'), createAcademicYear);
router.put('/academic-years/:id', requirePermission('MASTERS', 'edit'), updateAcademicYear);

// Programmes
router.get('/programmes', requirePermission('MASTERS', 'view'), listProgrammes);
router.post('/programmes', requirePermission('MASTERS', 'create'), createProgramme);
router.put('/programmes/:id', requirePermission('MASTERS', 'edit'), updateProgramme);

// Batches
router.get('/batches', requirePermission('MASTERS', 'view'), listBatches);
router.post('/batches', requirePermission('MASTERS', 'create'), createBatch);
router.put('/batches/:id', requirePermission('MASTERS', 'edit'), updateBatch);

// Semesters (tied to Academic Year)
router.get('/semesters', requirePermission('MASTERS', 'view'), listSemesters);
router.post('/semesters', requirePermission('MASTERS', 'create'), createSemester);
router.put('/semesters/:id', requirePermission('MASTERS', 'edit'), updateSemester);

// Sections
router.get('/sections', requirePermission('MASTERS', 'view'), listSections);
router.post('/sections', requirePermission('MASTERS', 'create'), createSection);
router.put('/sections/:id', requirePermission('MASTERS', 'edit'), updateSection);

export default router;
