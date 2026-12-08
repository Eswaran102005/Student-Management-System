import { Router } from 'express';
import {
  getInAppNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearReadNotifications,
  getPreferences,
  updatePreferences,
  getTemplates,
  updateTemplate,
  getDeliveryLogs,
  retryNotification,
  getDeliveryStats,
} from '../controllers/notifications.controller';
import { authenticateToken } from '../middlewares/auth';
import { requirePermission } from '../middlewares/rbac';

const router = Router();

router.use(authenticateToken);

// User In-App Notifications
router.get('/inbox', getInAppNotifications);
router.get('/inbox/unread-count', getUnreadCount);
router.patch('/inbox/:id/read', markNotificationRead);
router.post('/inbox/read-all', markAllNotificationsRead);
router.delete('/inbox/clear-read', clearReadNotifications);
router.delete('/inbox/:id', deleteNotification);

// User Notification Preferences
router.get('/preferences', getPreferences);
router.put('/preferences', updatePreferences);

// Administrative Templates, Logs & Delivery Statistics
router.get('/stats', requirePermission('NOTIFICATIONS', 'view'), getDeliveryStats);
router.get('/templates', requirePermission('NOTIFICATIONS', 'view'), getTemplates);
router.put('/templates/:code', requirePermission('NOTIFICATIONS', 'edit'), updateTemplate);
router.get('/logs', requirePermission('NOTIFICATIONS', 'view'), getDeliveryLogs);
router.post('/logs/:id/retry', requirePermission('NOTIFICATIONS', 'create'), retryNotification);

export default router;
