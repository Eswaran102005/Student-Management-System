import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import MessagingService, {
  MESSAGE_CATEGORIES,
  messagingEventBus,
} from '../services/messaging.service';
import { prisma } from '../prisma';

const ATTACHMENT_DIR = path.resolve(process.cwd(), 'uploads/attachments');
if (!fs.existsSync(ATTACHMENT_DIR)) {
  fs.mkdirSync(ATTACHMENT_DIR, { recursive: true });
}

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
];

// ZOD SCHEMAS
const sendMessageSchema = z.object({
  recipientIds: z.array(z.string().min(1)).min(1, 'At least one recipient is required'),
  subject: z.string().trim().min(2, 'Subject must be at least 2 characters').max(200),
  content: z.string().trim().min(5, 'Message content must be at least 5 characters'),
  category: z.enum(MESSAGE_CATEGORIES).optional().default('Administrative Notice'),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional().default('NORMAL'),
  allowReply: z.boolean().optional().default(true),
  parentMessageId: z.string().optional(),
  attachments: z
    .array(
      z.object({
        originalName: z.string(),
        storedPath: z.string(),
        fileSize: z.number(),
        mimeType: z.string(),
      })
    )
    .optional(),
});

const replyMessageSchema = z.object({
  content: z.string().trim().min(1, 'Reply content cannot be empty'),
  attachments: z
    .array(
      z.object({
        originalName: z.string(),
        storedPath: z.string(),
        fileSize: z.number(),
        mimeType: z.string(),
      })
    )
    .optional(),
});

const sendAnnouncementSchema = z.object({
  targetScope: z.enum(['ALL', 'DEPARTMENT', 'CLASS', 'SECTION', 'INDIVIDUAL']),
  targetDepartment: z.string().optional(),
  targetProgrammeId: z.string().optional(),
  targetBatchId: z.string().optional(),
  targetSectionId: z.string().optional(),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(250),
  content: z.string().trim().min(5, 'Announcement content must be at least 5 characters'),
  category: z.enum(MESSAGE_CATEGORIES).optional().default('Administrative Notice'),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional().default('HIGH'),
  attachments: z
    .array(
      z.object({
        originalName: z.string(),
        storedPath: z.string(),
        fileSize: z.number(),
        mimeType: z.string(),
      })
    )
    .optional(),
});

const uploadAttachmentSchema = z.object({
  fileName: z.string().min(1),
  fileData: z.string().min(1, 'Base64 file data required'),
  mimeType: z.string().min(1),
});

// ----------------------------------------------------
// 1. RECIPIENT DISCOVERY
// ----------------------------------------------------
export async function getAuthorizedRecipients(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { search, roleFilter, limit } = req.query;

    const result = await MessagingService.getAuthorizedRecipients({
      userId,
      search: search ? String(search) : undefined,
      roleFilter: roleFilter ? String(roleFilter) : undefined,
      limit: limit ? parseInt(String(limit), 10) : undefined,
    });

    return res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. SEND MESSAGE
// ----------------------------------------------------
export async function sendMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const userRole = (req as any).user?.roleName || 'Student';
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const rawBody = { ...req.body };
    if (rawBody.recipientId && !rawBody.recipientIds) {
      rawBody.recipientIds = [rawBody.recipientId];
    }

    if (rawBody.attachment && !rawBody.attachments && rawBody.attachment.base64) {
      const fileData = rawBody.attachment.base64;
      const fileName = rawBody.attachment.fileName || 'attachment.bin';
      const mimeType = rawBody.attachment.mimeType || 'application/octet-stream';
      const base64Content = fileData.includes(';base64,') ? fileData.split(';base64,')[1] : fileData;
      const fileBuffer = Buffer.from(base64Content, 'base64');
      const ext = path.extname(fileName) || '.bin';
      const safeStoredName = `${crypto.randomUUID()}${ext}`;
      const storedPath = path.join(ATTACHMENT_DIR, safeStoredName);
      await fs.promises.writeFile(storedPath, fileBuffer);

      rawBody.attachments = [
        {
          originalName: path.basename(fileName),
          storedPath,
          fileSize: fileBuffer.length,
          mimeType,
        },
      ];
    }

    const data = sendMessageSchema.parse(rawBody);

    const result = await MessagingService.sendMessage({
      senderId: userId,
      senderRole: userRole,
      recipientIds: data.recipientIds,
      subject: data.subject,
      content: data.content,
      category: data.category,
      priority: data.priority,
      allowReply: data.allowReply,
      parentMessageId: data.parentMessageId,
      attachments: data.attachments,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        actorRole: userRole,
        action: 'INTERNAL_MESSAGE_SENT',
        module: 'MESSAGING',
        entityType: 'InternalMessage',
        entityId: result.messageId,
        newValue: JSON.stringify({
          subject: data.subject,
          category: data.category,
          recipientCount: result.recipientCount,
        }),
        reason: 'Direct internal message dispatched',
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Message delivered successfully',
      data: result,
    });
  } catch (err: any) {
    const isForbidden =
      err.message?.includes('Forbidden') ||
      err.message?.includes('not permitted') ||
      err.message?.includes('Access denied');
    return res.status(isForbidden ? 403 : 400).json({ success: false, message: err.message || 'Failed to send message' });
  }
}

// ----------------------------------------------------
// 3. REPLY TO MESSAGE
// ----------------------------------------------------
export async function replyMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const rawBody = { ...req.body };
    if (rawBody.attachment && !rawBody.attachments && rawBody.attachment.base64) {
      const fileData = rawBody.attachment.base64;
      const fileName = rawBody.attachment.fileName || 'attachment.bin';
      const mimeType = rawBody.attachment.mimeType || 'application/octet-stream';
      const base64Content = fileData.includes(';base64,') ? fileData.split(';base64,')[1] : fileData;
      const fileBuffer = Buffer.from(base64Content, 'base64');
      const ext = path.extname(fileName) || '.bin';
      const safeStoredName = `${crypto.randomUUID()}${ext}`;
      const storedPath = path.join(ATTACHMENT_DIR, safeStoredName);
      await fs.promises.writeFile(storedPath, fileBuffer);

      rawBody.attachments = [
        {
          originalName: path.basename(fileName),
          storedPath,
          fileSize: fileBuffer.length,
          mimeType,
        },
      ];
    }

    const data = replyMessageSchema.parse(rawBody);

    const result = await MessagingService.replyMessage({
      senderId: userId,
      parentMessageId: id,
      content: data.content,
      attachments: data.attachments,
    });

    return res.status(201).json({
      success: true,
      message: 'Reply sent successfully',
      data: result,
    });
  } catch (err: any) {
    const isForbidden =
      err.message?.includes('participant') ||
      err.message?.includes('Forbidden') ||
      err.message?.includes('not permitted') ||
      err.message?.includes('Access denied');
    return res.status(isForbidden ? 403 : 400).json({ success: false, message: err.message || 'Failed to reply' });
  }
}

// ----------------------------------------------------
// 4. SEND ANNOUNCEMENT
// ----------------------------------------------------
export async function sendAnnouncement(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const userRole = (req as any).user?.roleName || 'Student';
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const rawBody = { ...req.body };
    if (rawBody.attachment && !rawBody.attachments && rawBody.attachment.base64) {
      const fileData = rawBody.attachment.base64;
      const fileName = rawBody.attachment.fileName || 'attachment.bin';
      const mimeType = rawBody.attachment.mimeType || 'application/octet-stream';
      const base64Content = fileData.includes(';base64,') ? fileData.split(';base64,')[1] : fileData;
      const fileBuffer = Buffer.from(base64Content, 'base64');
      const ext = path.extname(fileName) || '.bin';
      const safeStoredName = `${crypto.randomUUID()}${ext}`;
      const storedPath = path.join(ATTACHMENT_DIR, safeStoredName);
      await fs.promises.writeFile(storedPath, fileBuffer);

      rawBody.attachments = [
        {
          originalName: path.basename(fileName),
          storedPath,
          fileSize: fileBuffer.length,
          mimeType,
        },
      ];
    }

    const data = sendAnnouncementSchema.parse(rawBody);

    const result = await MessagingService.sendAnnouncement({
      senderId: userId,
      senderRole: userRole,
      targetScope: data.targetScope,
      targetDepartment: data.targetDepartment,
      targetProgrammeId: data.targetProgrammeId,
      targetBatchId: data.targetBatchId,
      targetSectionId: data.targetSectionId,
      subject: data.subject,
      content: data.content,
      category: data.category,
      priority: data.priority,
      attachments: data.attachments,
    });

    await prisma.auditLog.create({
      data: {
        userId,
        actorRole: userRole,
        action: 'ANNOUNCEMENT_DISPATCHED',
        module: 'MESSAGING',
        entityType: 'InternalMessage',
        entityId: result.announcementId,
        newValue: JSON.stringify({
          subject: data.subject,
          targetScope: data.targetScope,
          recipientCount: result.recipientCount,
        }),
        reason: 'Authorized institutional announcement broadcast',
      },
    });

    return res.status(201).json({
      success: true,
      message: `Announcement broadcast to ${result.recipientCount} recipient(s).`,
      data: result,
    });
  } catch (err: any) {
    const isForbidden =
      err.message?.includes('Only') ||
      err.message?.includes('privileges') ||
      err.message?.includes('permission') ||
      err.message?.includes('Forbidden') ||
      err.message?.includes('not permitted') ||
      err.message?.includes('Access denied');
    return res.status(isForbidden ? 403 : 400).json({ success: false, message: err.message || 'Failed to broadcast announcement' });
  }
}

// ----------------------------------------------------
// 5. INBOX
// ----------------------------------------------------
export async function getInbox(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { page, limit, category, priority, isRead, isArchived, search } = req.query;

    const result = await MessagingService.getInbox({
      userId,
      page: page ? parseInt(String(page), 10) : undefined,
      limit: limit ? parseInt(String(limit), 10) : undefined,
      category: category ? String(category) : undefined,
      priority: priority ? String(priority) : undefined,
      isRead: typeof isRead !== 'undefined' ? String(isRead) === 'true' : undefined,
      isArchived: typeof isArchived !== 'undefined' ? String(isArchived) === 'true' : false,
      search: search ? String(search) : undefined,
    });

    return res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 6. SENT MESSAGES
// ----------------------------------------------------
export async function getSentMessages(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { page, limit, category, search } = req.query;

    const result = await MessagingService.getSentMessages({
      userId,
      page: page ? parseInt(String(page), 10) : undefined,
      limit: limit ? parseInt(String(limit), 10) : undefined,
      category: category ? String(category) : undefined,
      search: search ? String(search) : undefined,
    });

    return res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 7. MESSAGE DETAILS
// ----------------------------------------------------
export async function getMessageDetails(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const details = await MessagingService.getMessageDetails(id, userId);

    return res.json({
      success: true,
      data: details,
    });
  } catch (err: any) {
    return res.status(404).json({ success: false, message: err.message || 'Message not found' });
  }
}

// ----------------------------------------------------
// 8. MARK READ / UNREAD / ARCHIVE
// ----------------------------------------------------
export async function markAsRead(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const updated = await MessagingService.updateRecipientState(id, userId, { isRead: true });

    return res.json({ success: true, message: 'Message marked as read', data: updated });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Operation failed' });
  }
}

export async function markAsUnread(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const updated = await MessagingService.updateRecipientState(id, userId, { isRead: false });

    return res.json({ success: true, message: 'Message marked as unread', data: updated });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Operation failed' });
  }
}

export async function archiveMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const updated = await MessagingService.updateRecipientState(id, userId, { isArchived: true });

    return res.json({ success: true, message: 'Message archived successfully', data: updated });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Operation failed' });
  }
}

// ----------------------------------------------------
// 9. UNREAD COUNT
// ----------------------------------------------------
export async function getUnreadCount(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const count = await MessagingService.getUnreadCount(userId);

    return res.json({
      success: true,
      data: { unreadCount: count },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 10. REAL-TIME SERVER-SENT EVENTS (SSE) STREAM
// ----------------------------------------------------
export async function streamMessages(req: Request, res: Response) {
  const userId = (req as any).user?.id;
  if (!userId) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  // Keep long-lived SSE socket open without Node/proxy inactivity timeout
  req.socket?.setTimeout(0);
  res.setTimeout?.(0);

  // Setup SSE Headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  const safeWrite = (chunk: string) => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(chunk);
    }
  };

  safeWrite(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date() })}\n\n`);

  // Send initial unread count (wrapped safely so stream never throws after writeHead)
  try {
    const initialUnread = await MessagingService.getUnreadCount(userId);
    safeWrite(
      `data: ${JSON.stringify({
        type: 'unread_count',
        payload: { unreadCount: initialUnread },
        timestamp: new Date(),
      })}\n\n`
    );
  } catch (err) {
    console.warn('[SSE] Failed to load initial unread count:', err);
  }

  const eventListener = (payload: any) => {
    safeWrite(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const channel = `user:${userId}`;
  messagingEventBus.on(channel, eventListener);

  // Heartbeat keep-alive ping every 25 seconds
  const heartbeat = setInterval(() => {
    safeWrite(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    messagingEventBus.off(channel, eventListener);
    if (!res.writableEnded) {
      res.end();
    }
  });
}

// ----------------------------------------------------
// 11. ATTACHMENT UPLOAD & DOWNLOAD (PHASE 8)
// ----------------------------------------------------
export async function uploadAttachment(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { fileName, fileData, mimeType } = uploadAttachmentSchema.parse(req.body);

    if (!ALLOWED_MIME_TYPES.includes(mimeType.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported file type. Allowed formats: PDF, Images, Word, Excel, Plain Text, CSV.',
      });
    }

    // Strip base64 prefix if included (e.g., data:image/png;base64,...)
    const base64Content = fileData.includes(';base64,') ? fileData.split(';base64,')[1] : fileData;
    const fileBuffer = Buffer.from(base64Content, 'base64');

    // 10 MB maximum limit
    if (fileBuffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'File size exceeds maximum institutional limit of 10 MB.',
      });
    }

    const ext = path.extname(fileName) || '.bin';
    const safeStoredName = `${crypto.randomUUID()}${ext}`;
    const storedPath = path.join(ATTACHMENT_DIR, safeStoredName);

    await fs.promises.writeFile(storedPath, fileBuffer);

    return res.status(201).json({
      success: true,
      message: 'Attachment uploaded securely',
      data: {
        originalName: path.basename(fileName),
        storedPath,
        fileSize: fileBuffer.length,
        mimeType,
      },
    });
  } catch (err: any) {
    next(err);
  }
}

export async function downloadAttachment(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const attachment = await prisma.messageAttachment.findUnique({
      where: { id },
      include: {
        message: {
          include: { recipients: true },
        },
      },
    });

    if (!attachment) {
      return res.status(404).json({ success: false, message: 'Attachment not found' });
    }

    // Security check: User must be uploader OR sender OR recipient OR admin
    const caller = await MessagingService.resolveUserScope(userId);
    const isUploader = attachment.uploadedById === userId;
    const isSender = attachment.message?.senderId === userId;
    const isRecipient = attachment.message?.recipients.some((r) => r.recipientId === userId);
    const isAdmin = ['Super Admin', 'Admin'].includes(caller.roleName);

    if (!isUploader && !isSender && !isRecipient && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to download this attachment.',
      });
    }

    if (!fs.existsSync(attachment.storedPath)) {
      return res.status(404).json({ success: false, message: 'Physical file not found on disk' });
    }

    return res.download(attachment.storedPath, attachment.originalName);
  } catch (err) {
    next(err);
  }
}
