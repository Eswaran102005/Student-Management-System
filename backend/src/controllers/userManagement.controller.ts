import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../prisma';
import { hashToken } from '../utils/crypto';
import { hashPassword } from '../utils/password';
import { invalidateCache } from '../config/redis';
import {
  sendStaffInvitationEmail,
  sendPasswordResetEmail,
} from '../services/email.service';
import config from '../config/environment';

// ----------------------------------------------------
// VALIDATION SCHEMAS
// ----------------------------------------------------
const inviteUserSchema = z.object({
  roleName: z.enum([
    'Admin',
    'Principal',
    'HOD',
    'Faculty',
    'Staff',
    'Student',
    'Super Admin',
  ]),
  email: z.string().trim().email('Valid official email address is required'),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  contactNo: z.string().trim().min(10, 'Valid 10-digit mobile number required'),
  department: z.string().optional(),
  designation: z.string().optional(),
  employeeId: z.string().optional(),
  // Staff / Faculty / HOD specifics
  joiningDate: z.string().optional(),
  assignedSubjects: z.union([z.array(z.string()), z.string()]).optional(),
  assignedClasses: z.union([z.array(z.string()), z.string()]).optional(),
  // Student specifics
  registerNo: z.string().optional(),
  programmeId: z.string().optional(),
  batchId: z.string().optional(),
  sectionId: z.string().optional(),
  academicYear: z.string().optional(),
  gender: z.string().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']),
  reason: z.string().optional(),
});

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  contactNo: z.string().trim().min(10).optional(),
  department: z.string().optional(),
  designation: z.string().optional(),
  roleName: z.string().optional(),
});

// Helper: Assert Caller has User Management Permissions
function assertCanManageUsers(req: Request) {
  const user = (req as any).user;
  if (!user) {
    const error: any = new Error('Authentication required');
    error.status = 401;
    throw error;
  }

  const roleName = user.roleName || user.role?.name || user.role;
  const allowed = ['Super Admin', 'Admin', 'Principal'];

  if (!allowed.includes(roleName)) {
    const error: any = new Error('Forbidden: Only Admin and Principal are authorized to manage institutional users.');
    error.status = 403;
    throw error;
  }

  return { callerId: user.id, callerRole: roleName, callerName: user.fullName || 'Administrator' };
}

// ----------------------------------------------------
// 1. LIST USERS & INVITATIONS (FILTERABLE BY ROLE, STATUS, TAB)
// ----------------------------------------------------
export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    assertCanManageUsers(req);

    const {
      search,
      role,
      status,
      department,
      tab = 'all',
      page = 1,
      limit = 20,
    } = req.query;

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};

    // Search filter
    if (search) {
      const q = String(search).trim();
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { contactNo: { contains: q, mode: 'insensitive' } },
      ];
    }

    // Role filter
    if (role && role !== 'ALL') {
      where.role = { name: String(role) };
    }

    // Department filter
    if (department && department !== 'ALL') {
      where.department = { contains: String(department), mode: 'insensitive' };
    }

    // Status / Tab Filter
    if (tab === 'admin') {
      where.role = { name: { in: ['Admin', 'Super Admin'] } };
    } else if (tab === 'principal') {
      where.role = { name: 'Principal' };
    } else if (tab === 'hod') {
      where.role = { name: 'HOD' };
    } else if (tab === 'faculty') {
      where.role = { name: 'Faculty' };
    } else if (tab === 'staff') {
      where.role = { name: 'Staff' };
    } else if (tab === 'students') {
      where.role = { name: 'Student' };
    } else if (tab === 'inactive') {
      where.status = { in: ['SUSPENDED', 'DEACTIVATED', 'INACTIVE'] };
    } else if (tab === 'pending') {
      where.status = 'INVITATION_PENDING';
    } else if (status && status !== 'ALL') {
      where.status = String(status);
    }

    // Query registered users
    const [totalUsers, users, totalAll, totalActive, totalSuspended, totalPendingUsers] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          fullName: true,
          contactNo: true,
          department: true,
          designation: true,
          status: true,
          twoFactorEnabled: true,
          createdAt: true,
          updatedAt: true,
          role: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.user.count(),
      prisma.user.count({ where: { status: 'ACTIVE' } }),
      prisma.user.count({ where: { status: { in: ['SUSPENDED', 'DEACTIVATED', 'INACTIVE'] } } }),
      prisma.user.count({ where: { status: 'INVITATION_PENDING' } }),
    ]);

    // Also fetch pending staff invitations for the "pending" tab or overview
    const pendingInvitations = await prisma.staffInvitation.findMany({
      where: { status: 'PENDING' },
      select: {
        id: true,
        email: true,
        roleName: true,
        department: true,
        designation: true,
        academicScope: true,
        expiresAt: true,
        createdAt: true,
        status: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return res.json({
      success: true,
      data: {
        users,
        pendingInvitations,
        stats: {
          total: totalAll,
          active: totalActive,
          suspended: totalSuspended,
          pending: totalPendingUsers + pendingInvitations.length,
        },
        pagination: {
          total: totalUsers,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(totalUsers / limitNum) || 1,
        },
      },
    });
  } catch (err: any) {
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
}

// ----------------------------------------------------
// 2. CREATE & DISPATCH USER INVITATION (ROLE-SPECIFIC)
// ----------------------------------------------------
export async function createUserOrInvite(req: Request, res: Response, next: NextFunction) {
  try {
    const { callerId, callerRole, callerName } = assertCanManageUsers(req);

    const body = inviteUserSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase().trim();

    // Privilege Escalation Prevention: Only Super Admin can invite Super Admin or Admin accounts
    if (['Super Admin', 'Admin'].includes(body.roleName) && callerRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Only Super Administrators have authority to create or invite ${body.roleName} accounts.`,
      });
    }

    // Role-specific field validations
    if (body.roleName === 'Student') {
      if (!body.registerNo || !body.programmeId || !body.batchId || !body.sectionId) {
        return res.status(400).json({
          success: false,
          message: 'Register number, Programme, Batch, and Section are mandatory for Student registration.',
        });
      }

      // Academic Relationship Integrity Verification
      const prog = await prisma.programme.findUnique({
        where: { id: body.programmeId },
      });
      if (!prog || !prog.isActive) {
        return res.status(400).json({
          success: false,
          message: 'The selected Academic Programme does not exist or is inactive.',
        });
      }

      const batch = await prisma.batch.findUnique({
        where: { id: body.batchId },
      });
      if (!batch || !batch.isActive) {
        return res.status(400).json({
          success: false,
          message: 'The selected Batch does not exist or is inactive.',
        });
      }
      if (batch.programmeId !== body.programmeId) {
        return res.status(400).json({
          success: false,
          message: `Selected Batch '${batch.name}' does not belong to the selected Programme '${prog.name}'.`,
        });
      }

      const section = await prisma.section.findUnique({
        where: { id: body.sectionId },
      });
      if (!section || !section.isActive) {
        return res.status(400).json({
          success: false,
          message: 'The selected Section does not exist or is inactive.',
        });
      }
      if (section.batchId !== body.batchId) {
        return res.status(400).json({
          success: false,
          message: `Selected Section '${section.name}' does not belong to the selected Batch '${batch.name}'.`,
        });
      }
    } else if (['HOD', 'Faculty', 'Staff'].includes(body.roleName)) {
      if (!body.department) {
        return res.status(400).json({
          success: false,
          message: `Department is mandatory for ${body.roleName} registration.`,
        });
      }

      // Check Duplicate Employee ID if provided
      if (body.employeeId?.trim()) {
        const empId = body.employeeId.trim();
        const existingInv = await prisma.staffInvitation.findFirst({
          where: {
            academicScope: { contains: `"${empId}"` },
            status: { in: ['PENDING', 'ACCEPTED'] },
          },
        });
        if (existingInv) {
          return res.status(400).json({
            success: false,
            message: `Employee ID '${empId}' is already assigned to another institutional account.`,
          });
        }
      }
    }

    // 1. Check for Duplicate Email
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: `An institutional user with email ${normalizedEmail} already exists.`,
      });
    }

    // 2. Check for Duplicate Register Number (if Student)
    if (body.roleName === 'Student' && body.registerNo) {
      const existingStudent = await prisma.student.findUnique({
        where: { registerNo: body.registerNo.trim() },
      });
      if (existingStudent) {
        return res.status(400).json({
          success: false,
          message: `A student with Register Number '${body.registerNo}' already exists in the system.`,
        });
      }
    }

    // 3. Invalidate any existing pending invitations for this email
    await prisma.staffInvitation.updateMany({
      where: { email: normalizedEmail, status: 'PENDING' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });

    // 4. Resolve Target Role
    let role = await prisma.role.findFirst({
      where: { name: body.roleName },
    });
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: body.roleName,
          description: `${body.roleName} institutional role`,
          isSystem: true,
        },
      });
    }

    // 5. Generate 64-character Cryptographically Secure Token & SHA-256 Hash
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours expiry

    // Pack role-specific metadata into academicScope
    const scopeData: Record<string, any> = {
      fullName: body.fullName,
      contactNo: body.contactNo,
      employeeId: body.employeeId || null,
      joiningDate: body.joiningDate || null,
      assignedSubjects: body.assignedSubjects || null,
      assignedClasses: body.assignedClasses || null,
      registerNo: body.registerNo || null,
      programmeId: body.programmeId || null,
      batchId: body.batchId || null,
      sectionId: body.sectionId || null,
      academicYear: body.academicYear || null,
    };

    // 6. Atomically Create Invitation, User (INVITATION_PENDING), and Student (if Student)
    const result = await prisma.$transaction(async (tx) => {
      // Create Invitation Record
      const invitation = await tx.staffInvitation.create({
        data: {
          email: normalizedEmail,
          roleId: role.id,
          roleName: body.roleName,
          department: body.department || null,
          designation: body.designation || null,
          academicScope: JSON.stringify(scopeData),
          tokenHash,
          invitedById: callerId,
          expiresAt,
          status: 'PENDING',
        },
      });

      // Temporary random password hash for pending user account
      const tempHash = await hashPassword(crypto.randomBytes(16).toString('hex'));

      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: tempHash,
          fullName: body.fullName,
          contactNo: body.contactNo,
          roleId: role.id,
          status: 'INVITATION_PENDING',
          department: body.department || null,
          designation: body.designation || null,
        },
      });

      // If Student, create student roster entry so they belong to their section
      let student = null;
      if (body.roleName === 'Student' && body.registerNo && body.programmeId && body.batchId && body.sectionId) {
        student = await tx.student.create({
          data: {
            applicationId: `ADM-${Date.now().toString().slice(-6)}`,
            registerNo: body.registerNo.trim(),
            fullName: body.fullName,
            gender: body.gender || 'Not Specified',
            contactNo: body.contactNo,
            parentEmail: normalizedEmail,
            institutionName: 'Apex University',
            courseName: body.department || 'Undergraduate Programme',
            status: 'ACTIVE',
            programmeId: body.programmeId,
            batchId: body.batchId,
            sectionId: body.sectionId,
          },
        });
      }

      // Record Security Audit Entry
      await tx.auditLog.create({
        data: {
          userId: callerId,
          actorRole: callerRole,
          action: 'USER_INVITATION_CREATED',
          module: 'USER_RIGHTS',
          entityType: 'User',
          entityId: user.id,
          newValue: JSON.stringify({
            email: normalizedEmail,
            role: body.roleName,
            department: body.department,
            studentId: student?.id || null,
          }),
          reason: `Invited as ${body.roleName} by ${callerName}`,
        },
      });

      return { invitation, user, student };
    });

    // 7. Dispatch Official Invitation Email
    const emailRes = await sendStaffInvitationEmail(
      normalizedEmail,
      callerName,
      body.roleName,
      body.department || null,
      rawToken
    );

    return res.status(201).json({
      success: true,
      message: `Official invitation successfully dispatched to ${normalizedEmail}`,
      data: {
        userId: result.user.id,
        invitationId: result.invitation.id,
        email: normalizedEmail,
        roleName: body.roleName,
        expiresAt,
        studentId: result.student?.id || null,
        previewUrl: emailRes.previewUrl,
        // Expose token strictly in automated test mode
        token: process.env.NODE_ENV === 'test' ? rawToken : undefined,
      },
    });
  } catch (err: any) {
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
}

// ----------------------------------------------------
// 3. UPDATE USER STATUS (ACTIVE / SUSPENDED / DEACTIVATED)
// ----------------------------------------------------
export async function updateUserStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { callerId, callerRole, callerName } = assertCanManageUsers(req);
    const { id } = req.params;
    const { status, reason } = updateStatusSchema.parse(req.body);

    // Prevent modifying self
    if (id === callerId) {
      return res.status(400).json({
        success: false,
        message: 'Action rejected: You cannot suspend or deactivate your own account.',
      });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user not found.' });
    }

    // Privilege protection: Non-superadmins cannot modify Super Admin
    if (targetUser.role?.name === 'Super Admin' && callerRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Administrators can alter Super Admin account status.',
      });
    }

    // Update status
    const updated = await prisma.user.update({
      where: { id },
      data: { status },
      include: { role: true },
    });

    // If SUSPENDED or DEACTIVATED, immediately revoke all active sessions
    if (status === 'SUSPENDED' || status === 'DEACTIVATED') {
      await prisma.userSession.deleteMany({ where: { userId: id } });
    }
    await invalidateCache(`user:perm:${id}`);

    // Audit Logging
    await prisma.auditLog.create({
      data: {
        userId: callerId,
        actorRole: callerRole,
        action: `USER_STATUS_${status}`,
        module: 'USER_RIGHTS',
        entityType: 'User',
        entityId: id,
        oldValue: JSON.stringify({ status: targetUser.status }),
        newValue: JSON.stringify({ status }),
        reason: reason || `Account status updated to ${status} by ${callerName}`,
      },
    });

    return res.json({
      success: true,
      message: `User account status successfully updated to ${status}.`,
      data: {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        role: updated.role.name,
        status: updated.status,
      },
    });
  } catch (err: any) {
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
}

// ----------------------------------------------------
// 4. UPDATE USER PERSONAL DETAILS
// ----------------------------------------------------
export async function updateUserDetails(req: Request, res: Response, next: NextFunction) {
  try {
    const { callerId, callerRole, callerName } = assertCanManageUsers(req);
    const { id } = req.params;
    const body = updateUserSchema.parse(req.body);

    const targetUser = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'Target user not found.' });
    }

    // Escalation guard: Non-superadmins cannot alter Super Admin or grant Super Admin/Admin
    if (targetUser.role?.name === 'Super Admin' && callerRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Administrators can alter Super Admin accounts.',
      });
    }

    let newRoleId = undefined;
    if (body.roleName && body.roleName !== targetUser.role?.name) {
      if (['Super Admin', 'Admin'].includes(body.roleName) && callerRole !== 'Super Admin') {
        return res.status(403).json({
          success: false,
          message: `Forbidden: Only Super Administrators can grant the ${body.roleName} role.`,
        });
      }
      if (id === callerId) {
        return res.status(400).json({
          success: false,
          message: 'Action rejected: You cannot change your own role.',
        });
      }

      const roleObj = await prisma.role.findFirst({ where: { name: body.roleName } });
      if (roleObj) newRoleId = roleObj.id;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        fullName: body.fullName ?? undefined,
        contactNo: body.contactNo ?? undefined,
        department: body.department ?? undefined,
        designation: body.designation ?? undefined,
        roleId: newRoleId,
      },
      include: { role: true },
    });

    await invalidateCache(`user:perm:${id}`);

    // Record audit event
    await prisma.auditLog.create({
      data: {
        userId: callerId,
        actorRole: callerRole,
        action: 'USER_PROFILE_UPDATED',
        module: 'USER_RIGHTS',
        entityType: 'User',
        entityId: id,
        newValue: JSON.stringify(body),
        reason: `Profile updated by ${callerName}`,
      },
    });

    return res.json({
      success: true,
      message: 'User details updated successfully.',
      data: {
        id: updated.id,
        fullName: updated.fullName,
        email: updated.email,
        contactNo: updated.contactNo,
        department: updated.department,
        designation: updated.designation,
        role: updated.role.name,
        status: updated.status,
      },
    });
  } catch (err: any) {
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
}

// ----------------------------------------------------
// 5. RESEND INVITATION
// ----------------------------------------------------
export async function resendInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const { callerId, callerRole, callerName } = assertCanManageUsers(req);
    const { id } = req.params;

    // Check by user ID or invitation ID
    let invitation = await prisma.staffInvitation.findFirst({
      where: { OR: [{ id }, { email: id }] },
    });

    if (!invitation) {
      // Check user
      const user = await prisma.user.findUnique({
        where: { id },
        include: { role: true },
      });
      if (!user) {
        return res.status(404).json({ success: false, message: 'User or invitation not found.' });
      }

      // Find latest invitation for this user's email
      invitation = await prisma.staffInvitation.findFirst({
        where: { email: user.email },
        orderBy: { createdAt: 'desc' },
      });

      if (!invitation) {
        // Create fresh invitation record
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = hashToken(rawToken);
        const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

        invitation = await prisma.staffInvitation.create({
          data: {
            email: user.email,
            roleId: user.roleId,
            roleName: user.role.name,
            department: user.department,
            designation: user.designation,
            tokenHash,
            invitedById: callerId,
            expiresAt,
            status: 'PENDING',
          },
        });

        const emailRes = await sendStaffInvitationEmail(
          user.email,
          callerName,
          user.role.name,
          user.department || null,
          rawToken
        );

        return res.json({
          success: true,
          message: `Fresh invitation token generated and dispatched to ${user.email}`,
          data: { previewUrl: emailRes.previewUrl, token: process.env.NODE_ENV === 'test' ? rawToken : undefined },
        });
      }
    }

    // Refresh existing invitation
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    await prisma.staffInvitation.update({
      where: { id: invitation.id },
      data: {
        tokenHash,
        expiresAt,
        status: 'PENDING',
        invitedById: callerId,
      },
    });

    const emailRes = await sendStaffInvitationEmail(
      invitation.email,
      callerName,
      invitation.roleName,
      invitation.department || null,
      rawToken
    );

    // Audit Log
    await prisma.auditLog.create({
      data: {
        userId: callerId,
        actorRole: callerRole,
        action: 'USER_INVITATION_RESENT',
        module: 'USER_RIGHTS',
        entityType: 'StaffInvitation',
        entityId: invitation.id,
        reason: `Invitation resent to ${invitation.email} by ${callerName}`,
      },
    });

    return res.json({
      success: true,
      message: `Invitation successfully resent to ${invitation.email}`,
      data: {
        invitationId: invitation.id,
        email: invitation.email,
        expiresAt,
        previewUrl: emailRes.previewUrl,
        token: process.env.NODE_ENV === 'test' ? rawToken : undefined,
      },
    });
  } catch (err: any) {
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
}

// ----------------------------------------------------
// 6. ADMIN INITIATE PASSWORD RESET
// ----------------------------------------------------
export async function adminResetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { callerId, callerRole, callerName } = assertCanManageUsers(req);
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role.name === 'Super Admin' && callerRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Administrators can initiate password reset for Super Admin.',
      });
    }

    // Generate reset token
    const rawResetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawResetToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Invalidate existing reset tokens
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: tokenHash,
        expiresAt,
      },
    });

    const emailRes = await sendPasswordResetEmail(user.email, rawResetToken, user.fullName);

    await prisma.auditLog.create({
      data: {
        userId: callerId,
        actorRole: callerRole,
        action: 'ADMIN_INITIATED_PASSWORD_RESET',
        module: 'USER_RIGHTS',
        entityType: 'User',
        entityId: user.id,
        reason: `Password reset initiated by ${callerName}`,
      },
    });

    return res.json({
      success: true,
      message: `Password reset link dispatched to ${user.email}`,
      data: {
        previewUrl: emailRes.previewUrl,
        resetToken: process.env.NODE_ENV === 'test' ? rawResetToken : undefined,
      },
    });
  } catch (err: any) {
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
}

// ----------------------------------------------------
// 7. SAFE DELETE OR DEACTIVATE
// ----------------------------------------------------
export async function deleteOrDeactivateUser(req: Request, res: Response, next: NextFunction) {
  try {
    const { callerId, callerRole, callerName } = assertCanManageUsers(req);
    const { id } = req.params;

    if (id === callerId) {
      return res.status(400).json({
        success: false,
        message: 'Action rejected: You cannot delete or deactivate your own account.',
      });
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        role: true,
        markedHeaders: { select: { id: true }, take: 1 },
        auditedEntries: { select: { id: true }, take: 1 },
        auditLogs: { select: { id: true }, take: 1 },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role.name === 'Super Admin' && callerRole !== 'Super Admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only Super Administrators can remove Super Admin accounts.',
      });
    }

    const hasLinkedRecords =
      user.markedHeaders.length > 0 ||
      user.auditedEntries.length > 0 ||
      user.auditLogs.length > 0;

    if (hasLinkedRecords) {
      // Safely transition to DEACTIVATED to preserve historical integrity
      await prisma.user.update({
        where: { id },
        data: { status: 'DEACTIVATED' },
      });
      await prisma.userSession.deleteMany({ where: { userId: id } });

      await prisma.auditLog.create({
        data: {
          userId: callerId,
          actorRole: callerRole,
          action: 'USER_DEACTIVATED_INTEGRITY_SAFEGUARD',
          module: 'USER_RIGHTS',
          entityType: 'User',
          entityId: id,
          reason: `Account has historical records; transitioned to DEACTIVATED by ${callerName} instead of hard deletion.`,
        },
      });

      return res.json({
        success: true,
        message: 'User has linked academic or attendance records. Account was safely transitioned to DEACTIVATED to preserve system data integrity.',
        data: { status: 'DEACTIVATED' },
      });
    }

    // Clean user with no linked records can be safely removed
    await prisma.user.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        userId: callerId,
        actorRole: callerRole,
        action: 'USER_DELETED',
        module: 'USER_RIGHTS',
        entityType: 'User',
        entityId: id,
        reason: `User account deleted by ${callerName}`,
      },
    });

    return res.json({
      success: true,
      message: 'User account removed successfully.',
    });
  } catch (err: any) {
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
}
