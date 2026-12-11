import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import OtpService from '../services/otp.service';
import { hashPassword } from '../utils/password';
import {
  sendStudentOtpEmail,
  sendStudentRegistrationConfirmationEmail,
  sendStudentApprovalEmail,
  sendStudentRejectionEmail,
} from '../services/email.service';
import NotificationService from '../services/notification.service';
import { invalidateCache } from '../config/redis';
import { generateSequentialRegNo } from './student.controller';

const sendOtpSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().optional(),
  registerNo: z.string().trim().optional(),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email(),
  otp: z.string().min(6).max(6),
});

const submitStudentRegistrationSchema = z.object({
  verificationTicket: z.string().min(1, 'Verification ticket is required'),
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().trim().email(),
  password: z.string().min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  contactNo: z.string().min(10, 'Valid 10-digit mobile number required'),
  fatherName: z.string().optional(),
  fatherMobileNo: z.string().optional(),
  district: z.string().optional(),
  state: z.string().optional(),
  pinCode: z.string().optional(),
  applicationId: z.string().trim().optional(),
  registerNo: z.string().trim().optional(),
  programmeId: z.string().min(1, 'Programme is required'),
  department: z.string().optional(),
  batchId: z.string().min(1, 'Batch is required'),
  semesterId: z.string().optional(),
  sectionId: z.string().min(1, 'Section is required'),
  academicYearId: z.string().optional(),
}).refine(
  (data) => Boolean((data.applicationId && data.applicationId.trim()) || (data.registerNo && data.registerNo.trim())),
  { message: 'Either Register Number or Application/Admission Number is required', path: ['applicationId'] }
);

// ----------------------------------------------------
// 1. SEND REGISTRATION OTP
// ----------------------------------------------------
export async function sendStudentRegistrationOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, fullName, registerNo } = sendOtpSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();
    const normalizedRegNo = registerNo ? registerNo.trim().toUpperCase() : undefined;
    const ipAddress = (req.ip || req.socket.remoteAddress || '').slice(0, 50);

    // Check duplicate in existing Users, Students, and approved Self-Registrations
    const [existingUser, existingStudent, activeRegistration] = await Promise.all([
      prisma.user.findUnique({ where: { email: normalizedEmail } }),
      prisma.student.findFirst({
        where: {
          OR: [
            { applicationId: normalizedEmail },
            { parentEmail: normalizedEmail },
          ],
        },
      }),
      prisma.studentSelfRegistration.findFirst({
        where: { email: normalizedEmail, status: { in: ['PENDING_APPROVAL', 'APPROVED'] } },
      }),
    ]);

    if (existingUser || existingStudent || (activeRegistration && activeRegistration.status === 'APPROVED')) {
      return res.status(400).json({
        success: false,
        message: 'An active student account already exists with this email address. Please proceed to login.',
      });
    }

    if (activeRegistration && activeRegistration.status === 'PENDING_APPROVAL') {
      return res.status(400).json({
        success: false,
        message: `An application (${activeRegistration.applicationId}) with this email is already awaiting institutional approval.`,
      });
    }

    // If registerNo is provided, ensure it is not already pending/claimed by another user account
    if (normalizedRegNo) {
      const [pendingRegWithNo, studentWithNo] = await Promise.all([
        prisma.studentSelfRegistration.findFirst({
          where: {
            registerNo: normalizedRegNo,
            email: { not: normalizedEmail },
            status: { in: ['PENDING_APPROVAL', 'APPROVED'] },
          },
        }),
        prisma.student.findUnique({ where: { registerNo: normalizedRegNo } }),
      ]);

      if (pendingRegWithNo) {
        return res.status(400).json({
          success: false,
          message: `Register Number '${normalizedRegNo}' is already registered under another student application.`,
        });
      }

      if (studentWithNo?.parentEmail) {
        const linkedUser = await prisma.user.findUnique({
          where: { email: studentWithNo.parentEmail.toLowerCase() },
        });
        if (linkedUser) {
          return res.status(400).json({
            success: false,
            message: `Register Number '${normalizedRegNo}' already has an active student login account.`,
          });
        }
      }
    }

    const { rawOtp, otpId } = await OtpService.generateOtp({
      email: normalizedEmail,
      purpose: 'STUDENT_REGISTRATION',
      ipAddress,
    });

    // Real SMTP dispatch to the exact student email
    try {
      const emailResult = await sendStudentOtpEmail(normalizedEmail, rawOtp, fullName);
      if (!emailResult || !emailResult.messageId) {
        throw new Error('Mail provider did not confirm message acceptance.');
      }
      // Anchor 30s expiration from SMTP dispatch acceptance
      await OtpService.markDispatched(otpId, 'STUDENT_REGISTRATION');
    } catch (emailErr: any) {
      console.error(`❌ [SMTP DISPATCH ERROR] Failed to dispatch OTP to ${normalizedEmail}:`, emailErr.message);
      // Safely purge the unverified challenge to prevent dangling unverified tokens
      await prisma.emailVerificationOtp.deleteMany({
        where: {
          email: normalizedEmail,
          purpose: 'STUDENT_REGISTRATION',
          isVerified: false,
        },
      }).catch(() => {});

      const isDev = process.env.NODE_ENV === 'development';
      const safeDetail =
        isDev && (emailErr?.code === 'SMTP_NOT_CONFIGURED' || emailErr?.code === 'SMTP_AUTH_FAILED' || emailErr?.code === 'SMTP_CONNECTION_FAILED')
          ? emailErr.message
          : 'Unable to send verification code email. Please verify your email address or check back shortly.';

      return res.status(502).json({
        success: false,
        message: safeDetail,
      });
    }

    return res.json({
      success: true,
      message: 'A 6-digit verification code has been dispatched to your email address.',
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'Failed to send OTP' });
  }
}

// ----------------------------------------------------
// 2. VERIFY REGISTRATION OTP
// ----------------------------------------------------
export async function verifyStudentRegistrationOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, otp } = verifyOtpSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();

    const { verificationTicket } = await OtpService.verifyOtp({
      email: normalizedEmail,
      otp,
      purpose: 'STUDENT_REGISTRATION',
    });

    return res.json({
      success: true,
      message: 'Email verified successfully. You may now complete your registration details.',
      data: {
        email: normalizedEmail,
        verificationTicket,
      },
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, message: err.message || 'OTP verification failed' });
  }
}

// ----------------------------------------------------
// 3. SUBMIT STUDENT REGISTRATION FORM
// ----------------------------------------------------
export async function submitStudentRegistration(req: Request, res: Response, next: NextFunction) {
  try {
    const data = submitStudentRegistrationSchema.parse(req.body);
    const normalizedEmail = data.email.toLowerCase().trim();
    const normalizedRegNo = data.registerNo ? data.registerNo.trim().toUpperCase() : undefined;
    const effectiveAppId = (data.applicationId && data.applicationId.trim())
      ? data.applicationId.trim().toUpperCase()
      : `APP-${normalizedRegNo || Date.now()}`;

    // Validate academic hierarchy before consuming verification ticket or storing
    const [prog, batch, section] = await Promise.all([
      prisma.programme.findUnique({ where: { id: data.programmeId } }),
      prisma.batch.findUnique({ where: { id: data.batchId } }),
      prisma.section.findUnique({ where: { id: data.sectionId } }),
    ]);

    if (!prog || !prog.isActive) {
      return res.status(400).json({ success: false, message: 'Selected Programme does not exist or is inactive.' });
    }
    if (!batch || !batch.isActive || batch.programmeId !== data.programmeId) {
      return res.status(400).json({ success: false, message: 'Selected Batch is invalid or does not belong to the selected Programme.' });
    }
    if (!section || !section.isActive || section.batchId !== data.batchId) {
      return res.status(400).json({ success: false, message: 'Selected Section is invalid or does not belong to the selected Batch.' });
    }

    // Enforce and consume single-use verification ticket
    const isValidTicket = await OtpService.consumeTicket(
      normalizedEmail,
      'STUDENT_REGISTRATION',
      data.verificationTicket
    );

    if (!isValidTicket) {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired email verification ticket. Please verify your email again.',
      });
    }

    // Verify uniqueness of applicationId and registerNo (ignoring prior REJECTED submissions by the same applicant)
    const [existingAppStudent, existingAppReg, existingRegByEmail, existingRegWithNo, existingStudentWithNo] = await Promise.all([
      prisma.student.findUnique({ where: { applicationId: effectiveAppId } }),
      prisma.studentSelfRegistration.findUnique({ where: { applicationId: effectiveAppId } }),
      prisma.studentSelfRegistration.findUnique({ where: { email: normalizedEmail } }),
      normalizedRegNo
        ? prisma.studentSelfRegistration.findFirst({
            where: {
              registerNo: normalizedRegNo,
              email: { not: normalizedEmail },
              status: { in: ['PENDING_APPROVAL', 'APPROVED'] },
            },
          })
        : Promise.resolve(null),
      normalizedRegNo
        ? prisma.student.findUnique({ where: { registerNo: normalizedRegNo } })
        : Promise.resolve(null),
    ]);

    if (
      (existingAppStudent && (!normalizedRegNo || existingAppStudent.registerNo !== normalizedRegNo)) ||
      (existingAppReg && !(existingAppReg.email === normalizedEmail && existingAppReg.status === 'REJECTED'))
    ) {
      return res.status(400).json({
        success: false,
        message: `Application ID '${effectiveAppId}' is already registered in the system.`,
      });
    }

    if (existingRegWithNo) {
      return res.status(400).json({
        success: false,
        message: `Register Number '${normalizedRegNo}' is already associated with another student application.`,
      });
    }

    if (existingStudentWithNo?.parentEmail) {
      const existingOwner = await prisma.user.findUnique({
        where: { email: existingStudentWithNo.parentEmail.toLowerCase() },
      });
      if (existingOwner) {
        return res.status(400).json({
          success: false,
          message: `Register Number '${normalizedRegNo}' is already assigned to an active student login account.`,
        });
      }
    }

    if (existingRegByEmail && existingRegByEmail.status !== 'REJECTED') {
      return res.status(400).json({
        success: false,
        message: 'A registration application for this email already exists.',
      });
    }

    const passwordHash = await hashPassword(data.password);

    const registrationData = {
      fullName: data.fullName,
      email: normalizedEmail,
      passwordHash,
      contactNo: data.contactNo,
      fatherName: data.fatherName || null,
      fatherMobileNo: data.fatherMobileNo || null,
      district: data.district || null,
      state: data.state || null,
      pinCode: data.pinCode || null,
      applicationId: effectiveAppId,
      registerNo: normalizedRegNo || null,
      programmeId: data.programmeId,
      department: data.department || null,
      batchId: data.batchId,
      semesterId: data.semesterId || null,
      sectionId: data.sectionId,
      academicYearId: data.academicYearId || null,
      status: 'PENDING_APPROVAL',
      emailVerifiedAt: new Date(),
      reviewedById: null,
      reviewedAt: null,
      reviewRemarks: null,
    };

    // Save or re-submit previously rejected self-registration application
    const registration = existingRegByEmail
      ? await prisma.studentSelfRegistration.update({
          where: { id: existingRegByEmail.id },
          data: registrationData,
        })
      : await prisma.studentSelfRegistration.create({
          data: registrationData,
        });

    // Send confirmation email to applicant
    sendStudentRegistrationConfirmationEmail(normalizedEmail, data.fullName, effectiveAppId).catch(() => {});

    // Alert Administrators of new pending registration
    const adminRole = await prisma.role.findFirst({
      where: { name: { in: ['Admin', 'Super Admin'] } },
    });
    if (adminRole) {
      const admins = await prisma.user.findMany({
        where: { roleId: adminRole.id, status: 'ACTIVE' },
        select: { id: true },
        take: 5,
      });
      for (const adm of admins) {
        NotificationService.createInAppNotification(
          adm.id,
          'New Student Registration Pending Review',
          `${data.fullName} (${normalizedRegNo || effectiveAppId}) has registered and is pending approval.`,
          'INFO',
          '/admin/security?tab=students'
        ).catch(() => {});
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Student registration submitted successfully. Your account is pending institutional approval.',
      data: {
        registrationId: registration.id,
        applicationId: registration.applicationId,
        status: registration.status,
      },
    });
  } catch (err: any) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. LIST PENDING REGISTRATIONS (ADMIN / PRINCIPAL)
// ----------------------------------------------------
export async function getPendingStudentRegistrations(req: Request, res: Response, next: NextFunction) {
  try {
    const { status = 'PENDING_APPROVAL', search, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = String(status);
    }
    if (search) {
      where.OR = [
        { fullName: { contains: String(search), mode: 'insensitive' } },
        { email: { contains: String(search), mode: 'insensitive' } },
        { applicationId: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.studentSelfRegistration.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.studentSelfRegistration.count({ where }),
    ]);

    return res.json({
      success: true,
      data: {
        items,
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
// 5. REVIEW STUDENT REGISTRATION (APPROVE / REJECT)
// ----------------------------------------------------
export async function reviewStudentRegistration(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { action, remarks, registerNo } = req.body;
    const reviewerId = (req as any).user?.id;
    const reviewerRole = (req as any).user?.roleName;

    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be APPROVE or REJECT' });
    }

    const reg = await prisma.studentSelfRegistration.findUnique({
      where: { id },
    });

    if (!reg) {
      return res.status(404).json({ success: false, message: 'Registration record not found' });
    }

    if (reg.status !== 'PENDING_APPROVAL') {
      return res.status(400).json({
        success: false,
        message: `This application has already been ${reg.status.toLowerCase()}`,
      });
    }

    if (action === 'APPROVE') {
      // 1. Use admin-provided Register No -> applicant's submitted Register No -> sequential generator
      let finalRegNo = (registerNo && String(registerNo).trim().toUpperCase())
        || (reg.registerNo && reg.registerNo.trim().toUpperCase())
        || '';
      if (!finalRegNo) {
        finalRegNo = await generateSequentialRegNo(reg.programmeId, reg.batchId, reg.sectionId);
      }

      // Check if registerNo exists in Student roster; allow linking if no active User owns it yet
      const existingStudent = await prisma.student.findUnique({
        where: { registerNo: finalRegNo },
      });
      if (existingStudent && existingStudent.parentEmail) {
        const linkedUser = await prisma.user.findUnique({
          where: { email: existingStudent.parentEmail.toLowerCase() },
        });
        if (linkedUser && linkedUser.email.toLowerCase() !== reg.email.toLowerCase()) {
          return res.status(400).json({
            success: false,
            message: `Register Number ${finalRegNo} is already assigned to another student.`,
          });
        }
      }

      // Find or create 'Student' role
      let studentRole = await prisma.role.findFirst({
        where: { name: 'Student' },
      });
      if (!studentRole) {
        studentRole = await prisma.role.create({
          data: {
            name: 'Student',
            description: 'Student Portal Access',
            isSystem: true,
          },
        });
      }

      // Resolve programme and course name
      const programme = await prisma.programme.findUnique({ where: { id: reg.programmeId } });

      // Transaction: Create/Link Student + User + Update SelfRegistration
      await prisma.$transaction(async (tx) => {
        if (existingStudent) {
          await tx.student.update({
            where: { id: existingStudent.id },
            data: {
              fullName: reg.fullName,
              contactNo: reg.contactNo,
              parentEmail: reg.email,
              parentContactNo: reg.fatherMobileNo || existingStudent.parentContactNo,
              courseName: programme?.name || existingStudent.courseName,
              status: 'ACTIVE',
              programmeId: reg.programmeId,
              batchId: reg.batchId,
              sectionId: reg.sectionId,
            },
          });
        } else {
          await tx.student.create({
            data: {
              applicationId: reg.applicationId,
              registerNo: finalRegNo,
              fullName: reg.fullName,
              contactNo: reg.contactNo,
              parentEmail: reg.email,
              parentContactNo: reg.fatherMobileNo || null,
              institutionName: 'Apex College of Higher Education',
              courseName: programme?.name || 'Undergraduate Degree',
              status: 'ACTIVE',
              programmeId: reg.programmeId,
              batchId: reg.batchId,
              sectionId: reg.sectionId,
            },
          });
        }

        // Create or activate official User record with the student's registered password
        const existingUser = await tx.user.findUnique({
          where: { email: reg.email },
        });
        if (existingUser) {
          await tx.user.update({
            where: { id: existingUser.id },
            data: {
              passwordHash: reg.passwordHash,
              fullName: reg.fullName,
              contactNo: reg.contactNo,
              roleId: studentRole!.id,
              status: 'ACTIVE',
              twoFactorEnabled: false,
            },
          });
        } else {
          await tx.user.create({
            data: {
              email: reg.email,
              passwordHash: reg.passwordHash,
              fullName: reg.fullName,
              contactNo: reg.contactNo,
              roleId: studentRole!.id,
              status: 'ACTIVE',
              twoFactorEnabled: false,
            },
          });
        }

        // Update Self-Registration status
        await tx.studentSelfRegistration.update({
          where: { id: reg.id },
          data: {
            status: 'APPROVED',
            registerNo: finalRegNo,
            reviewedById: reviewerId,
            reviewedAt: new Date(),
            reviewRemarks: remarks || 'Approved by Academic Office',
          },
        });

        // Log security audit event
        await tx.auditLog.create({
          data: {
            userId: reviewerId,
            actorRole: reviewerRole,
            action: 'STUDENT_REGISTRATION_APPROVED',
            module: 'STUDENT_REGISTRATION',
            entityType: 'StudentSelfRegistration',
            entityId: reg.id,
            newValue: JSON.stringify({ registerNo: finalRegNo, status: 'APPROVED' }),
            reason: remarks || 'Registration verified and approved',
          },
        });
      });

      // Clear any pre-approval login attempt / lockout counters so student can log in immediately
      const normalizedRegEmail = reg.email.toLowerCase().trim();
      await Promise.all([
        invalidateCache(`login_attempts:${normalizedRegEmail}`),
        invalidateCache(`login_lockout:${normalizedRegEmail}`),
      ]);

      // Dispatch activation email
      sendStudentApprovalEmail(reg.email, reg.fullName, finalRegNo).catch(() => {});

      return res.json({
        success: true,
        message: `Student registration approved successfully. Register No: ${finalRegNo} assigned.`,
        data: {
          registerNo: finalRegNo,
          status: 'APPROVED',
        },
      });
    } else {
      // REJECT workflow
      await prisma.studentSelfRegistration.update({
        where: { id: reg.id },
        data: {
          status: 'REJECTED',
          reviewedById: reviewerId,
          reviewedAt: new Date(),
          reviewRemarks: remarks || 'Rejected by Administrator',
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: reviewerId,
          actorRole: reviewerRole,
          action: 'STUDENT_REGISTRATION_REJECTED',
          module: 'STUDENT_REGISTRATION',
          entityType: 'StudentSelfRegistration',
          entityId: reg.id,
          reason: remarks || 'Application does not meet institutional requirements',
        },
      });

      sendStudentRejectionEmail(reg.email, reg.fullName, remarks).catch(() => {});

      return res.json({
        success: true,
        message: 'Student registration application rejected',
        data: { status: 'REJECTED' },
      });
    }
  } catch (err: any) {
    next(err);
  }
}

