import { Router } from 'express';
import {
  getAuthorizedRecipients,
  sendMessage,
  replyMessage,
  sendAnnouncement,
  getInbox,
  getSentMessages,
  getMessageDetails,
  markAsRead,
  markAsUnread,
  archiveMessage,
  getUnreadCount,
  streamMessages,
  uploadAttachment,
  downloadAttachment,
} from '../controllers/messaging.controller';
import { authenticateToken } from '../middlewares/auth';

const router = Router();

// Protect all messaging endpoints with authentication
router.use(authenticateToken);

// 1. Recipient discovery & Real-time SSE Stream
router.get('/recipients', getAuthorizedRecipients);
router.get('/authorized-recipients', getAuthorizedRecipients);
router.get('/stream', streamMessages);
router.get('/unread-count', getUnreadCount);

// 2. Core Messaging & Announcements
router.get('/inbox', getInbox);
router.get('/sent', getSentMessages);
router.post('/send', sendMessage);
router.post('/announcements', sendAnnouncement);
router.post('/:id/reply', replyMessage);

// 3. Attachments
router.post('/attachments/upload', uploadAttachment);
router.get('/attachments/:id/download', downloadAttachment);

// 4. Message details & Read state operations
router.get('/:id', getMessageDetails);
router.patch('/:id/read', markAsRead);
router.patch('/:id/unread', markAsUnread);
router.patch('/:id/archive', archiveMessage);

export default router;

