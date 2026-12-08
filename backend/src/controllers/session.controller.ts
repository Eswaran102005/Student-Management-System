import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma';
import { hashToken } from '../utils/crypto';
import { invalidateCache } from '../config/redis';

/**
 * Parse user agent to extract clean device, browser, and OS name
 */
export function parseUserAgent(ua: string): { browser: string; os: string; device: string } {
  let browser = 'Unknown Browser';
  let os = 'Unknown OS';
  let device = 'Desktop';

  if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = 'Safari';
  else if (/edg/i.test(ua)) browser = 'Edge';

  if (/windows/i.test(ua)) os = 'Windows';
  else if (/macintosh|mac os x/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';
  else if (/android/i.test(ua)) { os = 'Android'; device = 'Mobile'; }
  else if (/iphone|ipad|ipod/i.test(ua)) { os = 'iOS'; device = 'Mobile'; }

  return { browser, os, device };
}

// ----------------------------------------------------
// 1. LIST ACTIVE USER SESSIONS
// ----------------------------------------------------
export async function listUserSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const currentRefreshToken = req.body?.refreshToken || req.cookies?.eduattend_refresh_token;
    const currentHashed = currentRefreshToken ? hashToken(currentRefreshToken) : null;

    const sessions = await prisma.userSession.findMany({
      where: {
        userId,
        expiresAt: { gt: new Date() },
        isRevoked: false,
      },
      orderBy: { lastActiveAt: 'desc' },
    });

    const formatted = sessions.map((s) => ({
      id: s.id,
      device: s.device || 'Desktop',
      browser: s.browser || 'Web Browser',
      os: s.os || 'Desktop OS',
      ipAddress: s.ipAddress || '127.0.0.1',
      location: s.location || 'Local Gateway',
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
      isCurrent: currentHashed ? s.token === currentHashed : false,
    }));

    return res.json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. REVOKE SPECIFIC SESSION
// ----------------------------------------------------
export async function revokeUserSession(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { id } = req.params;

    const session = await prisma.userSession.findFirst({
      where: { id, userId },
    });

    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found or access denied' });
    }

    await prisma.userSession.delete({ where: { id } });
    await invalidateCache(`user:perm:${userId}`);

    return res.json({ success: true, message: 'Session revoked successfully' });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. REVOKE ALL OTHER SESSIONS
// ----------------------------------------------------
export async function revokeAllOtherSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const currentRefreshToken = req.body?.refreshToken || req.cookies?.eduattend_refresh_token;
    const currentHashed = currentRefreshToken ? hashToken(currentRefreshToken) : null;

    const whereClause: any = { userId };
    if (currentHashed) {
      whereClause.token = { not: currentHashed };
    }

    const result = await prisma.userSession.deleteMany({
      where: whereClause,
    });

    await invalidateCache(`user:perm:${userId}`);

    return res.json({
      success: true,
      message: 'All other active sessions have been terminated',
      data: { revokedCount: result.count },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. ADMIN SESSION OVERSIGHT
// ----------------------------------------------------
export async function adminListAllSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      expiresAt: { gt: new Date() },
      isRevoked: false,
    };

    if (search) {
      where.user = {
        OR: [
          { email: { contains: String(search), mode: 'insensitive' } },
          { fullName: { contains: String(search), mode: 'insensitive' } },
        ],
      };
    }

    const [sessions, total] = await Promise.all([
      prisma.userSession.findMany({
        where,
        include: {
          user: {
            select: { id: true, email: true, fullName: true, role: { select: { name: true } } },
          },
        },
        orderBy: { lastActiveAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.userSession.count({ where }),
    ]);

    return res.json({
      success: true,
      data: {
        sessions,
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

export async function adminRevokeAnySession(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const adminId = (req as any).user?.id;
    const adminRole = (req as any).user?.roleName;

    const session = await prisma.userSession.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }

    await prisma.userSession.delete({ where: { id } });
    await invalidateCache(`user:perm:${session.userId}`);

    await prisma.auditLog.create({
      data: {
        userId: adminId,
        actorRole: adminRole,
        action: 'ADMIN_SESSION_REVOKED',
        module: 'SECURITY',
        entityType: 'UserSession',
        entityId: id,
        reason: `Terminated session for user ${session.user.email} by administrator`,
      },
    });

    return res.json({ success: true, message: 'User session successfully terminated' });
  } catch (err) {
    next(err);
  }
}

