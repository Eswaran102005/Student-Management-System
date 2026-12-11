import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../prisma';
import { config } from '../config/index';
import { sendPasswordResetEmail } from '../services/email.service';
import { verifyPassword, hashPassword } from '../utils/password';
import { hashToken } from '../utils/crypto';
import { getCache, setCache, invalidateCache } from '../config/redis';
import MfaService from '../services/mfa.service';
import { parseUserAgent } from './session.controller';

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, 'Password is required'),
});

const verifyMfaLoginSchema = z.object({
  mfaChallengeToken: z.string().min(1, 'MFA challenge token is required'),
  token: z.string().min(6, 'Verification code is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const disableMfaSchema = z.object({
  password: z.string().min(1, 'Password is required'),
  token: z.string().min(6, 'Verification code is required'),
});

// Helper to set secure authentication cookies
function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('eduattend_access_token', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge: 15 * 60 * 1000, // 15 mins
  });
  res.cookie('eduattend_refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

// Helper to build permission map
function buildPermissionsMap(role: any): Record<string, any> {
  const permissionsMap: Record<string, any> = {};
  if (role?.permissions) {
    for (const p of role.permissions) {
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
  }
  return permissionsMap;
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();
    const ipAddress = (req.ip || req.socket.remoteAddress || '').slice(0, 50);
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 200);

    // 1. Account Lockout Check (5 failed attempts = 15 min lockout)
    const lockoutKey = `login_lockout:${normalizedEmail}`;
    const attemptsKey = `login_attempts:${normalizedEmail}`;
    const lockoutUntil = await getCache<number>(lockoutKey);

    if (lockoutUntil && Date.now() < lockoutUntil) {
      const remainingMinutes = Math.max(1, Math.ceil((lockoutUntil - Date.now()) / 60000));
      return res.status(429).json({
        success: false,
        message: `Account is temporarily locked due to 5 consecutive failed login attempts. Please try again in ${remainingMinutes} minute(s).`,
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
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

    if (!user) {
      // Check if the user has a pending or rejected student self-registration matching their password
      const selfReg = await prisma.studentSelfRegistration.findUnique({
        where: { email: normalizedEmail },
      });
      if (selfReg) {
        const { isValid: regPassValid } = await verifyPassword(password, selfReg.passwordHash);
        if (regPassValid) {
          await invalidateCache(attemptsKey);
          await invalidateCache(lockoutKey);

          if (selfReg.status === 'PENDING_APPROVAL') {
            return res.status(403).json({
              success: false,
              code: 'REGISTRATION_PENDING_APPROVAL',
              message:
                'Your student registration is currently pending administrator approval. Once approved, you can sign in with your registered email and password.',
            });
          }
          if (selfReg.status === 'REJECTED') {
            return res.status(403).json({
              success: false,
              code: 'REGISTRATION_REJECTED',
              message:
                'Your student registration application was not approved. Please contact the administrator or submit a new application.',
            });
          }
          return res.status(403).json({
            success: false,
            message:
              'Your approved student portal account could not be located. Please contact an administrator.',
          });
        }
      }

      // Record failed attempt against IP/email to avoid timing enumeration
      const currentAttempts = (await getCache<number>(attemptsKey)) || 0;
      const newAttempts = currentAttempts + 1;
      await setCache(attemptsKey, newAttempts, 15 * 60);
      if (newAttempts >= 5) {
        await setCache(lockoutKey, Date.now() + 15 * 60 * 1000, 15 * 60);
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const { isValid: isMatch, needsRehash } = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      await prisma.loginHistory.create({
        data: {
          userId: user.id,
          ipAddress,
          userAgent,
          status: 'FAILED',
        },
      });

      const currentAttempts = (await getCache<number>(attemptsKey)) || 0;
      const newAttempts = currentAttempts + 1;
      await setCache(attemptsKey, newAttempts, 15 * 60);
      if (newAttempts >= 5) {
        await setCache(lockoutKey, Date.now() + 15 * 60 * 1000, 15 * 60);
      }

      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Reset failed login counters on successful authentication
    await invalidateCache(attemptsKey);
    await invalidateCache(lockoutKey);

    // Transparent Argon2id migration: upgrade legacy bcrypt hashes upon login
    if (needsRehash) {
      hashPassword(password)
        .then((newHash) => {
          prisma.user
            .update({
              where: { id: user.id },
              data: { passwordHash: newHash },
            })
            .catch((err) => console.error('Failed to update Argon2id hash:', err));
        })
        .catch(() => {});
    }

    if (user.status !== 'ACTIVE') {
      let statusMessage = 'Account is inactive or suspended. Please contact administrator.';
      if (user.status === 'SUSPENDED') {
        statusMessage = 'Account has been suspended. Please contact administrator.';
      } else if (user.status === 'DEACTIVATED') {
        statusMessage = 'Account has been deactivated. Please contact administrator.';
      } else if (user.status === 'INVITATION_PENDING') {
        statusMessage = 'Account invitation is pending activation. Please verify your official email.';
      }

      return res.status(403).json({
        success: false,
        message: statusMessage,
      });
    }

    // 2. Check for Multi-Factor Authentication (MFA / 2FA)
    if (user.twoFactorEnabled && user.twoFactorSecret) {
      const mfaChallengeToken = jwt.sign(
        { userId: user.id, purpose: 'mfa_login', jti: crypto.randomBytes(16).toString('hex') },
        config.jwt.accessSecret,
        { expiresIn: '5m' }
      );

      return res.json({
        success: true,
        mfaRequired: true,
        message: 'Two-factor authentication code required',
        data: {
          mfaChallengeToken,
          email: user.email,
        },
      });
    }

    // Record successful login
    await prisma.loginHistory.create({
      data: {
        userId: user.id,
        ipAddress,
        userAgent,
        status: 'SUCCESS',
      },
    });

    // Generate JWT Tokens
    const accessToken = jwt.sign(
      { userId: user.id, role: user.role.name },
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpiresIn as any }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, jti: crypto.randomBytes(16).toString('hex') },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn as any }
    );

    // Save hashed refresh token in UserSession with device fingerprinting
    const { browser, os, device } = parseUserAgent(userAgent);
    await prisma.userSession.create({
      data: {
        userId: user.id,
        token: hashToken(refreshToken),
        device,
        browser,
        os,
        ipAddress,
        location: 'Campus Gateway',
        lastActiveAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    // Set HttpOnly Cookies
    setAuthCookies(res, accessToken, refreshToken);

    return res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          roleId: user.roleId,
          role: user.role.name,
          contactNo: user.contactNo,
          permissions: buildPermissionsMap(user.role),
        },
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyMfaLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const { mfaChallengeToken, token } = verifyMfaLoginSchema.parse(req.body);
    const ipAddress = (req.ip || req.socket.remoteAddress || '').slice(0, 50);
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 200);

    let decoded: any;
    try {
      decoded = jwt.verify(mfaChallengeToken, config.jwt.accessSecret);
    } catch {
      return res.status(401).json({
        success: false,
        message: 'MFA challenge expired or invalid. Please login again.',
      });
    }

    if (decoded.purpose !== 'mfa_login' || !decoded.userId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid MFA challenge',
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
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

    if (!user || !user.twoFactorSecret || user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'User account not available for MFA login',
      });
    }

    const lockoutKey = `login_lockout:${user.email}`;
    const attemptsKey = `login_attempts:${user.email}`;
    const lockoutUntil = await getCache<number>(lockoutKey);
    if (lockoutUntil && Date.now() < lockoutUntil) {
      const remainingMinutes = Math.max(1, Math.ceil((lockoutUntil - Date.now()) / 60000));
      return res.status(429).json({
        success: false,
        message: `Account is temporarily locked due to consecutive failed verification attempts. Please try again in ${remainingMinutes} minute(s).`,
      });
    }

    if (decoded.jti) {
      const usedChallenge = await getCache<boolean>(`mfa_used:${decoded.jti}`);
      if (usedChallenge) {
        return res.status(401).json({
          success: false,
          message: 'MFA challenge has already been used. Please login again.',
        });
      }
    }

    const isValid = MfaService.verifyToken(token, user.twoFactorSecret);
    if (!isValid) {
      const currentAttempts = ((await getCache<number>(attemptsKey)) || 0) + 1;
      await setCache(attemptsKey, currentAttempts, 900);
      if (currentAttempts >= 5) {
        await setCache(lockoutKey, Date.now() + 15 * 60 * 1000, 900);
      }

      await prisma.loginHistory.create({
        data: {
          userId: user.id,
          ipAddress,
          userAgent,
          status: 'FAILED',
        },
      });
      return res.status(400).json({
        success: false,
        message: 'Invalid 6-digit verification code. Please check your authenticator app.',
      });
    }

    await invalidateCache(attemptsKey);
    await invalidateCache(lockoutKey);
    if (decoded.jti) {
      await setCache(`mfa_used:${decoded.jti}`, true, 300);
    }

    // Record successful login
    await prisma.loginHistory.create({
      data: {
        userId: user.id,
        ipAddress,
        userAgent,
        status: 'SUCCESS',
      },
    });

    // Generate JWT Tokens
    const accessToken = jwt.sign(
      { userId: user.id, role: user.role.name },
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpiresIn as any }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, jti: crypto.randomBytes(16).toString('hex') },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn as any }
    );

    // Save session with device fingerprinting
    const { browser, os, device } = parseUserAgent(userAgent);
    await prisma.userSession.create({
      data: {
        userId: user.id,
        token: hashToken(refreshToken),
        device,
        browser,
        os,
        ipAddress,
        location: 'Campus Gateway',
        lastActiveAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    setAuthCookies(res, accessToken, refreshToken);

    return res.json({
      success: true,
      message: 'MFA Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          roleId: user.roleId,
          role: user.role.name,
          contactNo: user.contactNo,
          permissions: buildPermissionsMap(user.role),
        },
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // Generic success message to avoid account enumeration
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account exists with that email, a password reset link has been dispatched.',
      });
    }

    // Invalidate existing tokens
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id },
    });

    // Create 30-min raw token and store hashed token at rest
    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashed = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: hashed,
        expiresAt,
      },
    });

    const emailResult = await sendPasswordResetEmail(user.email, rawToken, user.fullName);

    return res.json({
      success: true,
      message: 'If an account exists with that email, a password reset link has been dispatched.',
      data: {
        previewUrl: emailResult.previewUrl,
        resetToken: process.env.NODE_ENV === 'test' ? rawToken : undefined,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, newPassword } = resetPasswordSchema.parse(req.body);
    const hashed = hashToken(token);

    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token: hashed },
      include: { user: true },
    });

    if (!resetRecord || resetRecord.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Password reset token is invalid or has expired.',
      });
    }

    if (!resetRecord.user || ['SUSPENDED', 'DEACTIVATED'].includes(resetRecord.user.status)) {
      return res.status(403).json({
        success: false,
        message: 'Account is suspended or deactivated and cannot reset password.',
      });
    }

    const newHash = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: resetRecord.userId },
      data: { passwordHash: newHash },
    });

    // Remove token after use (single-use)
    await prisma.passwordResetToken.delete({
      where: { id: resetRecord.id },
    });

    // Revoke all existing sessions & permission cache for this user on password reset
    await prisma.userSession.deleteMany({
      where: { userId: resetRecord.userId },
    });
    await invalidateCache(`user:perm:${resetRecord.userId}`);

    return res.json({
      success: true,
      message: 'Password has been reset successfully. You can now login with your new password.',
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { oldPassword, newPassword } = changePasswordSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { isValid: isMatch } = await verifyPassword(oldPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password does not match our records',
      });
    }

    if (oldPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from your current password.',
      });
    }

    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    const currentRefreshToken = req.body?.refreshToken || req.cookies?.eduattend_refresh_token;
    const currentHashed = currentRefreshToken ? hashToken(currentRefreshToken) : null;
    await prisma.userSession.deleteMany({
      where: currentHashed ? { userId, token: { not: currentHashed } } : { userId },
    });
    await invalidateCache(`user:perm:${userId}`);

    return res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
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

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Build permissions and permitted navigation menus
    const permissionsMap = buildPermissionsMap(user.role);
    const allowedMenus: any[] = [];

    const sortedPermissions = [...user.role.permissions].sort(
      (a, b) => (a.module?.menuOrder || 0) - (b.module?.menuOrder || 0)
    );

    for (const p of sortedPermissions) {
      if (p.module && p.module.isActive) {
        if (p.canView || ['Admin', 'Super Admin'].includes(user.role.name)) {
          allowedMenus.push({
            name: p.module.name,
            code: p.module.code,
            menuOrder: p.module.menuOrder,
            icon: p.module.icon,
          });
        }
      }
    }

    return res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roleId: user.roleId,
        role: user.role.name,
        contactNo: user.contactNo,
        department: user.department,
        designation: user.designation,
        twoFactorEnabled: user.twoFactorEnabled,
        permissions: permissionsMap,
        allowedMenus,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Refresh Token Rotation (RTR) and Reuse Detection
 */
export async function refreshToken(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.body?.refreshToken || req.cookies?.eduattend_refresh_token;
    if (!token) {
      return res.status(400).json({ success: false, message: 'Refresh token required' });
    }

    let payload: any;
    try {
      payload = jwt.verify(token, config.jwt.refreshSecret);
    } catch {
      return res.status(403).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    const hashed = hashToken(token);
    const session = await prisma.userSession.findUnique({
      where: { token: hashed },
      include: {
        user: {
          include: { role: true },
        },
      },
    });

    // Token reuse detection: if token is verified by JWT signature but not found in active sessions,
    // it was already rotated or revoked — potentially compromised!
    if (!session) {
      if (payload.userId) {
        // Revoke all sessions for this user to mitigate breach
        await prisma.userSession.deleteMany({
          where: { userId: payload.userId },
        }).catch(() => {});
      }
      res.clearCookie('eduattend_access_token');
      res.clearCookie('eduattend_refresh_token');
      return res.status(403).json({
        success: false,
        message: 'Refresh token reused or invalidated. All sessions terminated for security. Please sign in again.',
      });
    }

    if (session.isRevoked || session.expiresAt < new Date()) {
      await prisma.userSession.delete({ where: { id: session.id } }).catch(() => {});
      return res.status(403).json({ success: false, message: 'Refresh token expired or revoked' });
    }

    const user = session.user;
    if (!user || user.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: 'Invalid user or account is not active' });
    }

    // Generate NEW Access Token and NEW Refresh Token (Rotation)
    const newAccessToken = jwt.sign(
      { userId: user.id, role: user.role.name },
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpiresIn as any }
    );

    const newRefreshToken = jwt.sign(
      { userId: user.id, jti: crypto.randomBytes(16).toString('hex') },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn as any }
    );

    // Rotate session: replace stored hash with new hashed refresh token
    await prisma.userSession.update({
      where: { id: session.id },
      data: {
        token: hashToken(newRefreshToken),
        lastActiveAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    setAuthCookies(res, newAccessToken, newRefreshToken);

    return res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Terminate current session and clear auth cookies
 */
export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    let userId: string | undefined = (req as any).user?.id;
    const token = req.body?.refreshToken || req.cookies?.eduattend_refresh_token;
    if (token) {
      const hashed = hashToken(token);
      const session = await prisma.userSession.findUnique({
        where: { token: hashed },
        select: { userId: true },
      }).catch(() => null);
      if (session?.userId) userId = userId || session.userId;
      await prisma.userSession.deleteMany({
        where: { token: hashed },
      }).catch(() => {});
    }

    if (!userId) {
      const authHeader = req.headers['authorization'];
      const accessToken =
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null) ||
        req.cookies?.eduattend_access_token;
      if (accessToken) {
        try {
          const decoded = jwt.verify(accessToken, config.jwt.accessSecret, { ignoreExpiration: true }) as {
            userId?: string;
          };
          if (decoded?.userId) userId = decoded.userId;
        } catch {
          // Ignore malformed access token on logout
        }
      }
    }

    if (userId) {
      // Invalidate permission cache
      await invalidateCache(`user:perm:${userId}`);
    }

    res.clearCookie('eduattend_access_token');
    res.clearCookie('eduattend_refresh_token');

    return res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// MULTI-FACTOR AUTHENTICATION (MFA / TOTP)
// ----------------------------------------------------
export async function setupMfa(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const { encryptedSecret, qrCodeDataUrl, backupCodes } = await MfaService.setupMfa(user.email);

    // Save encrypted secret in user record
    await prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: encryptedSecret },
    });

    return res.json({
      success: true,
      message: 'MFA setup initiated. Scan QR code in Authenticator App.',
      data: { qrCodeDataUrl, backupCodes },
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyAndEnableMfa(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    const { token } = req.body;
    if (!userId || !token) {
      return res.status(400).json({ success: false, message: 'Verification token required' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.twoFactorSecret) {
      return res.status(400).json({ success: false, message: 'MFA setup not found' });
    }

    const isValid = MfaService.verifyToken(String(token), user.twoFactorSecret);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Invalid 6-digit verification code' });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true },
    });

    return res.json({
      success: true,
      message: 'Two-Factor Authentication successfully enabled.',
    });
  } catch (err) {
    next(err);
  }
}

export async function disableMfa(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { password, token } = disableMfaSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.twoFactorSecret || !user.twoFactorEnabled) {
      return res.status(400).json({ success: false, message: 'MFA is not currently enabled' });
    }

    // Verify password first
    const { isValid: isPasswordValid } = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ success: false, message: 'Incorrect password' });
    }

    // Verify TOTP code
    const isTokenValid = MfaService.verifyToken(token, user.twoFactorSecret);
    if (!isTokenValid) {
      return res.status(400).json({ success: false, message: 'Invalid 6-digit verification code' });
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
      },
    });

    return res.json({
      success: true,
      message: 'Two-Factor Authentication successfully disabled.',
    });
  } catch (err) {
    next(err);
  }
}
