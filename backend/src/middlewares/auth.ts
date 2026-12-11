import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';
import { config } from '../config/index';
import { getCache, setCache } from '../config/redis';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: string;
  permissions: {
    [moduleCode: string]: {
      canView: boolean;
      canCreate: boolean;
      canEdit: boolean;
      canDelete: boolean;
      canExport: boolean;
      canApprove: boolean;
      otherRights?: string | null;
    };
  };
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  let token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  // Fallback to HttpOnly cookie if not present in Authorization header
  if (!token && req.cookies?.eduattend_access_token) {
    token = req.cookies.eduattend_access_token;
  }

  // Fallback to query param strictly for EventSource / SSE /stream connections
  if (!token && req.path.endsWith('/stream') && req.query?.token && typeof req.query.token === 'string') {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token required',
    });
  }

  try {
    const payload = jwt.verify(token, config.jwt.accessSecret) as { userId: string };

    // Multi-tier Permission Caching (Redis/Valkey 60s TTL)
    const cacheKey = `user:perm:${payload.userId}`;
    let cachedUser = await getCache<AuthenticatedUser>(cacheKey);

    if (!cachedUser) {
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        include: {
          role: {
            include: {
              permissions: {
                include: {
                  module: true,
                },
              },
            },
          },
        },
      });

      if (!user || user.status !== 'ACTIVE') {
        return res.status(403).json({
          success: false,
          message: 'Account is inactive or user not found',
        });
      }

      const permissionsMap: AuthenticatedUser['permissions'] = {};
      for (const p of user.role.permissions) {
        if (p.module && p.module.isActive) {
          permissionsMap[p.module.code] = {
            canView: p.canView,
            canCreate: p.canCreate,
            canEdit: p.canEdit,
            canDelete: p.canDelete,
            canExport: p.canExport,
            canApprove: p.canApprove,
            otherRights: p.otherRights,
          };
        }
      }

      cachedUser = {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roleId: user.roleId,
        roleName: user.role.name,
        permissions: permissionsMap,
      };

      // Cache for 60 seconds
      await setCache(cacheKey, cachedUser, 60);
    }

    req.user = cachedUser;
    next();
  } catch (err: any) {
    return res.status(403).json({
      success: false,
      message: 'Invalid or expired token',
    });
  }
}
