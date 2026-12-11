import { Router } from 'express';
import {
  listHolidays,
  createHoliday,
  listCalendarLevels,
  createCalendarLevel,
  listHourMappings,
  createHourMapping,
  listActivities,
  createActivity,
  createSubActivity,
  listNonWorkingDays,
  createNonWorkingDay,
  generateDayOrders,
  getDayOrderForDate,
  listWorkingDaySplits,
  createWorkingDaySplit,
  listCourseCalendarConfigs,
  upsertCourseCalendarConfig,
  listDayOrders,
} from '../controllers/calendar.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// Day order lookup for any authenticated user (used on Dashboard date picker)
router.get('/day-order', getDayOrderForDate);

// Holidays
router.get('/holidays', requirePermission('CALENDAR', 'view'), listHolidays);
router.post('/holidays', requirePermission('CALENDAR', 'create'), createHoliday);

// Calendar Levels
router.get('/levels', requirePermission('CALENDAR', 'view'), listCalendarLevels);
router.post('/levels', requirePermission('CALENDAR', 'create'), createCalendarLevel);

// Hour Mappings
router.get('/hours', requirePermission('CALENDAR', 'view'), listHourMappings);
router.post('/hours', requirePermission('CALENDAR', 'create'), createHourMapping);

// Activities & Sub-Activities
router.get('/activities', requirePermission('CALENDAR', 'view'), listActivities);
router.post('/activities', requirePermission('CALENDAR', 'create'), createActivity);
router.post('/sub-activities', requirePermission('CALENDAR', 'create'), createSubActivity);

// Non-Working Days
router.get('/non-working-days', requirePermission('CALENDAR', 'view'), listNonWorkingDays);
router.post('/non-working-days', requirePermission('CALENDAR', 'create'), createNonWorkingDay);

// Working Day Splits
router.get('/working-day-splits', requirePermission('CALENDAR', 'view'), listWorkingDaySplits);
router.post('/working-day-splits', requirePermission('CALENDAR', 'create'), createWorkingDaySplit);

// Course Calendar Configuration
router.get('/course-configs', requirePermission('CALENDAR', 'view'), listCourseCalendarConfigs);
router.post('/course-configs', requirePermission('CALENDAR', 'create'), upsertCourseCalendarConfig);

// Day Order Generator & Allocations
router.get('/day-orders', requirePermission('CALENDAR', 'view'), listDayOrders);
router.post('/generate-day-orders', requirePermission('CALENDAR', 'create'), generateDayOrders);

export default router;
