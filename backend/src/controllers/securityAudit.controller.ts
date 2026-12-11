import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma';
import { invalidateCache } from '../config/redis';

export async function getSecurityDashboardMetrics(req: Request, res: Response, next: NextFunction) {
  try {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      mfaUsers,
      pendingStudents,
      pendingStaffInvitations,
      activeSessions,
      failedLogins24h,
      deliveryFailures24h,
      totalNotifications,
      deliveredNotifications,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { twoFactorEnabled: true } }),
      prisma.studentSelfRegistration.count({ where: { status: 'PENDING_APPROVAL' } }),
      prisma.staffInvitation.count({ where: { status: 'PENDING' } }),
      prisma.userSession.count({ where: { expiresAt: { gt: new Date() }, isRevoked: false } }),
      prisma.loginHistory.count({ where: { status: 'FAILED', timestamp: { gte: twentyFourHoursAgo } } }),
      prisma.notificationLog.count({ where: { status: 'FAILED', createdAt: { gte: twentyFourHoursAgo } } }),
      prisma.notificationLog.count(),
      prisma.notificationLog.count({ where: { status: { in: ['SENT', 'DELIVERED'] } } }),
    ]);

    // Recent critical audit events
    const recentAuditLogs = await prisma.auditLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 10,
      include: {
        user: { select: { email: true, fullName: true } },
      },
    });

    // Recent failed logins
    const recentFailedLogins = await prisma.loginHistory.findMany({
      where: { status: 'FAILED' },
      orderBy: { timestamp: 'desc' },
      take: 8,
      include: {
        user: { select: { email: true, fullName: true, role: { select: { name: true } } } },
      },
    });

    const mfaCompliancePercent = totalUsers > 0 ? ((mfaUsers / totalUsers) * 100).toFixed(1) + '%' : '100%';
    const notificationDeliveryRate =
      totalNotifications > 0 ? ((deliveredNotifications / totalNotifications) * 100).toFixed(1) + '%' : '100%';

    return res.json({
      success: true,
      data: {
        metrics: {
          totalUsers,
          mfaUsers,
          mfaCompliancePercent,
          pendingStudents,
          pendingStaffInvitations,
          activeSessions,
          failedLogins24h,
          deliveryFailures24h,
          notificationDeliveryRate,
        },
        recentAuditLogs,
        recentFailedLogins,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const { action, module, status, search, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};
    if (action && action !== 'ALL') where.action = String(action);
    if (module && module !== 'ALL') where.module = String(module);
    if (status && status !== 'ALL') where.status = String(status);
    if (search) {
      where.OR = [
        { action: { contains: String(search), mode: 'insensitive' } },
        { module: { contains: String(search), mode: 'insensitive' } },
        { reason: { contains: String(search), mode: 'insensitive' } },
        { user: { email: { contains: String(search), mode: 'insensitive' } } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limitNum,
        include: {
          user: { select: { id: true, email: true, fullName: true, role: { select: { name: true } } } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return res.json({
      success: true,
      data: {
        logs,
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

export async function manageUserAccountSecurity(req: Request, res: Response, next: NextFunction) {
  try {
    const { userId } = req.params;
    const { action, reason } = req.body; // 'SUSPEND', 'ACTIVATE', 'RESET_MFA'
    const adminId = (req as any).user?.id;
    const adminRole = (req as any).user?.roleName;

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user not found' });
    }

    if (userId === adminId) {
      return res.status(400).json({ success: false, message: 'Action rejected: You cannot modify your own account security state.' });
    }

    if (targetUser.role?.name === 'Super Admin' && adminRole !== 'Super Admin') {
      return res.status(403).json({ success: false, message: 'Forbidden: Only Super Administrators can modify Super Admin accounts.' });
    }

    if (action === 'SUSPEND') {
      await prisma.user.update({
        where: { id: userId },
        data: { status: 'SUSPENDED' },
      });
      // Invalidate all active sessions for suspended user
      await prisma.userSession.deleteMany({ where: { userId } });
    } else if (action === 'ACTIVATE') {
      await prisma.user.update({
        where: { id: userId },
        data: { status: 'ACTIVE' },
      });
    } else if (action === 'RESET_MFA') {
      await prisma.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: false,
          twoFactorSecret: null,
        },
      });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid action' });
    }

    await invalidateCache(`user:perm:${userId}`);

    await prisma.auditLog.create({
      data: {
        userId: adminId,
        actorRole: adminRole,
        action: `USER_SECURITY_${action}`,
        module: 'USER_RIGHTS',
        entityType: 'User',
        entityId: userId,
        reason: reason || `Admin action: ${action}`,
      },
    });

    return res.json({
      success: true,
      message: `User account ${action.toLowerCase()} action completed successfully`,
    });
  } catch (err) {
    next(err);
  }
}

