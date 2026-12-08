import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import NotificationService from '../services/notification.service';

// ----------------------------------------------------
// 1. INBOX NOTIFICATIONS (USER SCOPED)
// ----------------------------------------------------
export async function getInAppNotifications(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { page = 1, limit = 20, isRead, type } = req.query;
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(String(limit), 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where: any = { userId };
    if (isRead !== undefined && isRead !== 'ALL') {
      where.isRead = String(isRead) === 'true';
    }
    if (type && type !== 'ALL') {
      where.type = String(type);
    }

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.inAppNotification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.inAppNotification.count({ where }),
      prisma.inAppNotification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getUnreadCount(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const unreadCount = await prisma.inAppNotification.count({
      where: { userId, isRead: false },
    });

    return res.json({ success: true, data: { unreadCount } });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Support 'all' parameter for backwards compatibility with existing UI
    if (id === 'all') {
      const updateResult = await prisma.inAppNotification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });
      return res.json({
        success: true,
        message: 'All notifications marked as read',
        data: { markedCount: updateResult.count },
      });
    }

    // Verify ownership before updating
    const existing = await prisma.inAppNotification.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found or access denied',
      });
    }

    const updated = await prisma.inAppNotification.update({
      where: { id },
      data: { isRead: true },
    });

    return res.json({ success: true, message: 'Notification marked as read', data: updated });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const result = await prisma.inAppNotification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return res.json({
      success: true,
      message: 'All notifications marked as read',
      data: { markedCount: result.count },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteNotification(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;

    const existing = await prisma.inAppNotification.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found or access denied',
      });
    }

    await prisma.inAppNotification.delete({ where: { id } });

    return res.json({ success: true, message: 'Notification deleted' });
  } catch (err) {
    next(err);
  }
}

export async function clearReadNotifications(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const result = await prisma.inAppNotification.deleteMany({
      where: { userId, isRead: true },
    });

    return res.json({
      success: true,
      message: 'Cleared read notifications',
      data: { deletedCount: result.count },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. USER NOTIFICATION PREFERENCES
// ----------------------------------------------------
const updatePreferencesSchema = z.object({
  emailNotifications: z.boolean().optional(),
  inAppNotifications: z.boolean().optional(),
  smsNotifications: z.boolean().optional(),
  whatsappNotifications: z.boolean().optional(),
  attendanceAlerts: z.boolean().optional(),
  leaveUpdates: z.boolean().optional(),
  securityAlerts: z.boolean().optional(),
  newsletterUpdates: z.boolean().optional(),
});

export async function getPreferences(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    let pref = await prisma.notificationPreference.findUnique({
      where: { userId },
    });

    if (!pref) {
      pref = await prisma.notificationPreference.create({
        data: {
          userId,
          emailNotifications: true,
          inAppNotifications: true,
          smsNotifications: false,
          whatsappNotifications: false,
          attendanceAlerts: true,
          leaveUpdates: true,
          securityAlerts: true,
          newsletterUpdates: false,
        },
      });
    }

    return res.json({ success: true, data: pref });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const data = updatePreferencesSchema.parse(req.body);

    // Rule: Mandatory security alerts CANNOT be disabled
    if (data.securityAlerts === false) {
      return res.status(400).json({
        success: false,
        message: 'Security alerts (login alerts, password reset, MFA notices) are mandatory and cannot be disabled.',
      });
    }

    const pref = await prisma.notificationPreference.upsert({
      where: { userId },
      update: {
        ...data,
        securityAlerts: true, // Always enforce true
      },
      create: {
        userId,
        ...data,
        securityAlerts: true,
      },
    });

    return res.json({
      success: true,
      message: 'Notification preferences updated successfully',
      data: pref,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. TEMPLATES MANAGEMENT (ADMIN)
// ----------------------------------------------------
export async function getTemplates(req: Request, res: Response, next: NextFunction) {
  try {
    const templates = await prisma.notificationTemplate.findMany({
      orderBy: { name: 'asc' },
    });

    return res.json({
      success: true,
      data: templates,
    });
  } catch (err) {
    next(err);
  }
}

const updateTemplateSchema = z.object({
  subject: z.string().min(1),
  bodyText: z.string().min(1),
  channels: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function updateTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const { code } = req.params;
    const data = updateTemplateSchema.parse(req.body);

    const template = await prisma.notificationTemplate.upsert({
      where: { code },
      update: data,
      create: {
        code,
        name: code.replace(/_/g, ' '),
        subject: data.subject,
        bodyText: data.bodyText,
        channels: data.channels || 'EMAIL,IN_APP',
        isActive: data.isActive ?? true,
      },
    });

    return res.json({
      success: true,
      data: template,
      message: 'Template updated successfully',
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. DELIVERY LOGS, RETRY & METRICS (ADMIN)
// ----------------------------------------------------
export async function getDeliveryLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, channel, search, limit = 50, page = 1 } = req.query;
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = String(status);
    }
    if (channel && channel !== 'ALL') {
      where.channel = String(channel);
    }
    if (search) {
      where.OR = [
        { recipient: { contains: String(search), mode: 'insensitive' } },
        { templateCode: { contains: String(search), mode: 'insensitive' } },
        { content: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.notificationLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.notificationLog.count({ where }),
    ]);

    return res.json({
      success: true,
      data: logs,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function retryNotification(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const result = await NotificationService.retry(id);

    return res.json({
      success: result.success,
      message: result.success ? 'Notification retry successful' : `Notification retry failed: ${result.reason}`,
      data: result,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Retry failed' });
  }
}

export async function getDeliveryStats(req: Request, res: Response, next: NextFunction) {
  try {
    const [total, sent, delivered, failed, queued, retrying] = await Promise.all([
      prisma.notificationLog.count(),
      prisma.notificationLog.count({ where: { status: 'SENT' } }),
      prisma.notificationLog.count({ where: { status: 'DELIVERED' } }),
      prisma.notificationLog.count({ where: { status: 'FAILED' } }),
      prisma.notificationLog.count({ where: { status: 'QUEUED' } }),
      prisma.notificationLog.count({ where: { status: 'RETRYING' } }),
    ]);

    const channelLogs = await prisma.notificationLog.groupBy({
      by: ['channel'],
      _count: { id: true },
    });

    const channelStats: Record<string, number> = {};
    for (const c of channelLogs) {
      channelStats[c.channel] = c._count.id;
    }

    return res.json({
      success: true,
      data: {
        total,
        sent,
        delivered,
        failed,
        queued,
        retrying,
        deliveryRate: total > 0 ? (((sent + delivered) / total) * 100).toFixed(1) + '%' : '100%',
        channelBreakdown: channelStats,
      },
    });
  } catch (err) {
    next(err);
  }
}
