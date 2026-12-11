import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../prisma';
import { hashToken, encryptSecret } from '../utils/crypto';
import { hashPassword } from '../utils/password';
import OtpService from '../services/otp.service';
import MfaService from '../services/mfa.service';
import {
  sendStaffInvitationEmail,
  sendStaffOtpEmail,
  sendSecurityAlertEmail,
} from '../services/email.service';
import NotificationService from '../services/notification.service';

const createInvitationSchema = z.object({
  email: z.string().trim().email(),
  roleName: z.enum([
    'Admin',
    'Principal',
    'Management',
    'HOD',
    'Faculty',
    'Staff',
    'Exam Cell',
    'Accountant',
    'Class Advisor',
    'Super Admin',
  ]),
  department: z.string().optional(),
  designation: z.string().optional(),
  academicScope: z.string().optional(),
  expiresInHours: z.number().int().min(1).max(168).default(72), // 1 to 7 days
});

const validateTokenQuerySchema = z.object({
  token: z.string().min(1, 'Token is required'),
});

const verifyInvitationOtpSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
  otp: z.string().min(6).max(6),
});

const completeProfileSchema = z.object({
  token: z.string().min(1, 'Invitation token is required'),
  verificationTicket: z.string().min(1, 'Verification ticket is required'),
  fullName: z.string().min(2, 'Full name is required'),
  contactNo: z.string().min(10, 'Valid contact number is required'),
  designation: z.string().optional(),
  employeeId: z.string().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  mfaSecret: z.string().min(1, 'MFA setup is mandatory for privileged staff accounts'),
  mfaToken: z.string().min(6).max(6, '6-digit MFA authenticator code is required'),
});

// ----------------------------------------------------
// 1. CREATE INVITATION (ADMIN / PRINCIPAL)
// ----------------------------------------------------
export async function createStaffInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createInvitationSchema.parse(req.body);
    const normalizedEmail = data.email.toLowerCase().trim();
    const inviterId = (req as any).user?.id;
    const inviterName = (req as any).user?.fullName || 'Administrator';
    const inviterRole = (req as any).user?.roleName;

    // Safety rule: Only Super Admin can invite Super Admin or Admin accounts
    if (['Super Admin', 'Admin'].includes(data.roleName) && inviterRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Only Super Administrators can invite ${data.roleName} accounts.`,
      });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'A user account with this email address is already active.',
      });
    }

    // Invalidate any existing pending invitations for this email
    await prisma.staffInvitation.updateMany({
      where: { email: normalizedEmail, status: 'PENDING' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });

    // Find or create role
    let role = await prisma.role.findFirst({
      where: { name: data.roleName },
    });
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: data.roleName,
          description: `${data.roleName} institutional staff role`,
          isSystem: true,
        },
      });
    }

    // Generate cryptographically secure random token (64 hex characters)
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + data.expiresInHours * 60 * 60 * 1000);

    const invitation = await prisma.staffInvitation.create({
      data: {
        email: normalizedEmail,
        roleId: role.id,
        roleName: data.roleName,
        department: data.department || null,
        designation: data.designation || null,
        academicScope: data.academicScope || null,
        tokenHash,
        invitedById: inviterId,
        expiresAt,
        status: 'PENDING',
      },
    });

    // Send official invitation email
    const emailRes = await sendStaffInvitationEmail(
      normalizedEmail,
      inviterName,
      data.roleName,
      data.department || null,
      rawToken
    );

    // Log security audit event
    await prisma.auditLog.create({
      data: {
        userId: inviterId,
        actorRole: inviterRole,
        action: 'STAFF_INVITATION_CREATED',
        module: 'USER_RIGHTS',
        entityType: 'StaffInvitation',
        entityId: invitation.id,
        newValue: JSON.stringify({ email: normalizedEmail, role: data.roleName, department: data.department }),
        reason: `Invited as ${data.roleName} by ${inviterName}`,
      },
    });

    return res.status(201).json({
      success: true,
      message: `Invitation successfully dispatched to ${normalizedEmail}`,
      data: {
        invitationId: invitation.id,
        email: normalizedEmail,
        role: data.roleName,
        expiresAt,
        previewUrl: emailRes.previewUrl,
        // Expose rawToken ONLY in test environment
        rawToken: process.env.NODE_ENV === 'test' ? rawToken : undefined,
      },
    });
  } catch (err: any) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. LIST INVITATIONS (ADMIN / PRINCIPAL)
// ----------------------------------------------------
export async function listStaffInvitations(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, search, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = String(status);
    }
    if (search) {
      where.OR = [
        { email: { contains: String(search), mode: 'insensitive' } },
        { roleName: { contains: String(search), mode: 'insensitive' } },
        { department: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    const [invitations, total] = await Promise.all([
      prisma.staffInvitation.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.staffInvitation.count({ where }),
    ]);

    return res.json({
      success: true,
      data: {
        invitations,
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

// ----------------------------------------------------
// 3. REVOKE INVITATION (ADMIN / PRINCIPAL)
// ----------------------------------------------------
export async function revokeStaffInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const inviterId = (req as any).user?.id;
    const inviterRole = (req as any).user?.roleName;

    const invitation = await prisma.staffInvitation.findUnique({
      where: { id },
    });

    if (!invitation) {
      return res.status(404).json({ success: false, message: 'Invitation not found' });
    }

    if (invitation.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: `Cannot revoke invitation with status '${invitation.status}'`,
      });
    }

    await prisma.staffInvitation.update({
      where: { id },
      data: {
        status: 'REVOKED',
        revokedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: inviterId,
        actorRole: inviterRole,
        action: 'STAFF_INVITATION_REVOKED',
        module: 'USER_RIGHTS',
        entityType: 'StaffInvitation',
        entityId: invitation.id,
        reason: 'Revoked by administrator',
      },
    });

    return res.json({ success: true, message: 'Invitation successfully revoked' });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. VALIDATE INVITATION TOKEN (PUBLIC)
// ----------------------------------------------------
export async function validateInvitationToken(req: Request, res: Response, next: NextFunction) {
  try {
    const { token } = validateTokenQuerySchema.parse(req.query);
    const tokenHash = hashToken(token);

    const invitation = await prisma.staffInvitation.findUnique({
      where: { tokenHash },
    });

    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'This invitation is invalid, expired, or has already been consumed.',
      });
    }

    // Mask email for display: e.g. j***@example.com
    const [local, domain] = invitation.email.split('@');
    const maskedEmail = `${local.charAt(0)}***@${domain}`;

    return res.json({
      success: true,
      data: {
        maskedEmail,
        roleName: invitation.roleName,
        department: invitation.department,
        designation: invitation.designation,
        expiresAt: invitation.expiresAt,
      },
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Invalid token' });
  }
}

// ----------------------------------------------------
// 5. SEND INVITATION OTP (PUBLIC)
// ----------------------------------------------------
export async function sendInvitationOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { token } = validateTokenQuerySchema.parse(req.body);
    const tokenHash = hashToken(token);
    const ipAddress = (req.ip || req.socket.remoteAddress || '').slice(0, 50);

    const invitation = await prisma.staffInvitation.findUnique({
      where: { tokenHash },
    });

    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Invitation is no longer valid or has expired.',
      });
    }

    const { rawOtp, otpId } = await OtpService.generateOtp({
      email: invitation.email,
      purpose: 'STAFF_INVITATION',
      ipAddress,
    });

    try {
      const emailRes = await sendStaffOtpEmail(invitation.email, rawOtp);
      if (!emailRes || !emailRes.messageId) {
        throw new Error('Mail provider did not confirm message acceptance.');
      }
      await OtpService.markDispatched(otpId, 'STAFF_INVITATION');
    } catch (emailErr: any) {
      console.error(`❌ [SMTP DISPATCH ERROR] Failed to dispatch staff OTP to ${invitation.email}:`, emailErr.message);
      await prisma.emailVerificationOtp.deleteMany({
        where: {
          email: invitation.email,
          purpose: 'STAFF_INVITATION',
          isVerified: false,
        },
      }).catch(() => {});
      return res.status(502).json({
        success: false,
        message: 'Unable to send verification code email. Please verify your email configuration and try again.',
      });
    }

    return res.json({
      success: true,
      message: 'A 6-digit verification code has been dispatched to your official email.',
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Failed to dispatch OTP' });
  }
}

// ----------------------------------------------------
// 6. VERIFY INVITATION OTP (PUBLIC)
// ----------------------------------------------------
export async function verifyInvitationOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, otp } = verifyInvitationOtpSchema.parse(req.body);
    const tokenHash = hashToken(token);

    const invitation = await prisma.staffInvitation.findUnique({
      where: { tokenHash },
    });

    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Invitation is invalid or has expired.',
      });
    }

    const { verificationTicket } = await OtpService.verifyOtp({
      email: invitation.email,
      otp,
      purpose: 'STAFF_INVITATION',
    });

    await prisma.staffInvitation.update({
      where: { id: invitation.id },
      data: { emailVerifiedAt: new Date() },
    });

    return res.json({
      success: true,
      message: 'Official email verified. You may now complete your profile and enroll in MFA.',
      data: {
        verificationTicket,
        email: invitation.email,
        roleName: invitation.roleName,
      },
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'OTP verification failed' });
  }
}

// ----------------------------------------------------
// 6b. GENERATE MANDATORY MFA SETUP FOR VERIFIED INVITATION
// ----------------------------------------------------
export async function setupInvitationMfa(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, verificationTicket } = z.object({
      token: z.string().min(1, 'Invitation token is required'),
      verificationTicket: z.string().min(1, 'Verification ticket is required'),
    }).parse(req.body);

    const tokenHash = hashToken(token);
    const invitation = await prisma.staffInvitation.findUnique({
      where: { tokenHash },
    });

    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Invitation is invalid or has expired.',
      });
    }

    // Verify that the user holds a valid, verified OTP ticket without consuming it yet
    const verifiedOtp = await prisma.emailVerificationOtp.findFirst({
      where: {
        email: invitation.email.toLowerCase().trim(),
        purpose: 'STAFF_INVITATION',
        verificationTicket,
        isVerified: true,
      },
    });

    if (!verifiedOtp || !verifiedOtp.verifiedAt || Date.now() - verifiedOtp.verifiedAt.getTime() > 30 * 60 * 1000) {
      return res.status(403).json({
        success: false,
        message: 'Email verification session expired or invalid. Please re-verify your email.',
      });
    }

    const setup = await MfaService.setupMfa(invitation.email);

    return res.json({
      success: true,
      data: {
        secret: setup.secret,
        qrCodeDataUrl: setup.qrCodeDataUrl,
        backupCodes: setup.backupCodes,
      },
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Failed to initialize MFA setup' });
  }
}

// ----------------------------------------------------
// 7. COMPLETE PROFILE & ACTIVATE STAFF (PUBLIC WITH TICKET)
// ----------------------------------------------------
export async function completeStaffProfileAndActivate(req: Request, res: Response, next: NextFunction) {
  try {
    const data = completeProfileSchema.parse(req.body);
    const tokenHash = hashToken(data.token);

    const invitation = await prisma.staffInvitation.findUnique({
      where: { tokenHash },
    });

    if (!invitation || invitation.status !== 'PENDING' || invitation.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Invitation is invalid, expired, or has already been used.',
      });
    }

    // Verify and consume single-use verification ticket
    const isValidTicket = await OtpService.consumeTicket(
      invitation.email,
      'STAFF_INVITATION',
      data.verificationTicket
    );

    if (!isValidTicket) {
      return res.status(403).json({
        success: false,
        message: 'Email verification ticket is invalid or expired. Please verify your email again.',
      });
    }

    // MANDATORY MFA VERIFICATION FOR PRIVILEGED ROLES
    const isMfaValid = MfaService.verifyToken(data.mfaToken, data.mfaSecret);
    if (!isMfaValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid 6-digit MFA code. Please ensure your Authenticator app is synchronized and try again.',
      });
    }

    const passwordHash = await hashPassword(data.password);
    const encryptedMfaSecret = encryptSecret(data.mfaSecret);

    // Atomically create or activate user and accept invitation
    const newUser = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { email: invitation.email },
      });

      let user;
      if (existingUser) {
        user = await tx.user.update({
          where: { id: existingUser.id },
          data: {
            passwordHash,
            fullName: data.fullName,
            contactNo: data.contactNo,
            status: 'ACTIVE',
            twoFactorEnabled: true,
            twoFactorSecret: encryptedMfaSecret,
            department: invitation.department || existingUser.department,
            designation: invitation.designation || existingUser.designation,
          },
        });
      } else {
        user = await tx.user.create({
          data: {
            email: invitation.email,
            passwordHash,
            fullName: data.fullName,
            contactNo: data.contactNo,
            roleId: invitation.roleId,
            status: 'ACTIVE',
            twoFactorEnabled: true,
            twoFactorSecret: encryptedMfaSecret,
            department: invitation.department || null,
            designation: invitation.designation || null,
          },
        });
      }

      await tx.staffInvitation.update({
        where: { id: invitation.id },
        data: {
          status: 'ACCEPTED',
          acceptedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          actorRole: invitation.roleName,
          action: 'STAFF_ACCOUNT_ACTIVATED',
          module: 'USER_RIGHTS',
          entityType: 'User',
          entityId: user.id,
          newValue: JSON.stringify({
            email: invitation.email,
            role: invitation.roleName,
            invitedBy: invitation.invitedById,
          }),
          reason: 'Invitation accepted and MFA enrolled successfully',
        },
      });

      return user;
    });

    // Notify inviting admin of completed activation
    NotificationService.createInAppNotification(
      invitation.invitedById,
      'Staff Account Activated',
      `${data.fullName} has accepted the invitation and activated their ${invitation.roleName} account.`,
      'SUCCESS',
      '/admin/user-rights'
    ).catch(() => {});

    return res.status(201).json({
      success: true,
      message: 'Account setup complete! Multi-Factor Authentication enrolled. You can now log in.',
      data: {
        userId: newUser.id,
        email: newUser.email,
        role: invitation.roleName,
      },
    });
  } catch (err: any) {
    next(err);
  }
}

