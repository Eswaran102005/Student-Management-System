import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { hashPassword } from '../utils/password';

// ----------------------------------------------------
// SEQUENTIAL REGISTER NUMBER GENERATOR
// ----------------------------------------------------
export async function validateAcademicHierarchy(programmeId: string, batchId: string, sectionId: string) {
  const [programme, batch, section] = await Promise.all([
    prisma.programme.findUnique({ where: { id: programmeId } }),
    prisma.batch.findUnique({ where: { id: batchId } }),
    prisma.section.findUnique({ where: { id: sectionId } }),
  ]);

  if (!programme || !programme.isActive) {
    throw Object.assign(new Error('Selected Programme does not exist or is inactive'), { status: 400 });
  }
  if (!batch || !batch.isActive || batch.programmeId !== programmeId) {
    throw Object.assign(new Error('Selected Batch is inactive or does not belong to the selected Programme'), { status: 400 });
  }
  if (!section || !section.isActive || section.batchId !== batchId) {
    throw Object.assign(new Error('Selected Section is inactive or does not belong to the selected Batch'), { status: 400 });
  }

  return { programme, batch, section };
}

export async function generateSequentialRegNoBatch(
  programmeId: string,
  batchId: string,
  sectionId: string,
  count: number = 1
): Promise<string[]> {
  const { programme, batch, section } = await validateAcademicHierarchy(programmeId, batchId, sectionId);

  // Extract clean code identifiers
  const progCode = programme.code.replace(/[^A-Za-z0-9]/g, '');
  // Extract start year from batch e.g., "2024-2027" -> "2024"
  const batchYear = batch.name.split('-')[0].trim() || '2024';
  // Extract section name e.g., "Section A" -> "A"
  const secCode = section.name.replace(/section/i, '').trim() || 'A';

  const prefix = `${progCode}-${batchYear}-${secCode}`;

  // Numeric max scan avoids lexicographic wraparound beyond 9999
  const existingStudents = await prisma.student.findMany({
    where: {
      programmeId,
      batchId,
      sectionId,
      registerNo: { startsWith: `${prefix}-` },
    },
    select: { registerNo: true },
  });

  let maxSeq = 0;
  for (const s of existingStudents) {
    const tail = s.registerNo.slice(prefix.length + 1);
    if (/^\d+$/.test(tail)) {
      const parsed = parseInt(tail, 10);
      if (parsed > maxSeq) maxSeq = parsed;
    }
  }

  const results: string[] = [];
  for (let i = 1; i <= count; i++) {
    results.push(`${prefix}-${String(maxSeq + i).padStart(4, '0')}`);
  }
  return results;
}

export async function generateSequentialRegNo(programmeId: string, batchId: string, sectionId: string) {
  const [regNo] = await generateSequentialRegNoBatch(programmeId, batchId, sectionId, 1);
  return regNo;
}

export async function getNextRegNoPreview(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId } = req.query;
    if (!programmeId || !batchId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'programmeId, batchId, and sectionId are all required to preview Register Number',
      });
    }

    const nextRegisterNo = await generateSequentialRegNo(
      String(programmeId),
      String(batchId),
      String(sectionId)
    );

    return res.json({
      success: true,
      data: { nextRegisterNo },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// CREATE STUDENT
// ----------------------------------------------------
const studentSchema = z.object({
  applicationId: z.string().min(1, 'Application ID is required'),
  registerNo: z.string().optional(),
  fullName: z.string().min(1, 'Student name is required'),
  gender: z.string().optional(),
  contactNo: z.string().min(1, 'Contact number is required'),
  parentEmail: z.string().email().optional().or(z.literal('')),
  parentContactNo: z.string().optional(),
  password: z.string().optional().or(z.literal('')),
  institutionName: z.string().min(1, 'Institution name is required'),
  courseName: z.string().min(1, 'Course name is required'),
  schoolLastStudied: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'LONG_ABSENT', 'DISCONTINUED']).default('ACTIVE'),
  programmeId: z.string().min(1, 'Programme is required'),
  batchId: z.string().min(1, 'Batch is required'),
  sectionId: z.string().min(1, 'Section is required'),
});

export async function createStudent(req: Request, res: Response, next: NextFunction) {
  try {
    const data = studentSchema.parse(req.body);

    // Validate parent-child academic hierarchy even if manual registerNo is supplied
    await validateAcademicHierarchy(data.programmeId, data.batchId, data.sectionId);

    // Check duplicate Application ID
    const existingApp = await prisma.student.findUnique({
      where: { applicationId: data.applicationId },
    });
    if (existingApp) {
      return res.status(400).json({ success: false, message: 'Application ID is already registered' });
    }

    // Auto-generate Register Number if not provided
    let regNo = data.registerNo?.trim();
    if (!regNo) {
      regNo = await generateSequentialRegNo(data.programmeId, data.batchId, data.sectionId);
    }

    // Check duplicate Register Number
    const existingReg = await prisma.student.findUnique({
      where: { registerNo: regNo },
    });
    if (existingReg) {
      return res.status(400).json({ success: false, message: `Register Number ${regNo} is already assigned` });
    }

    const { password: portalPassword, ...studentPayload } = data;
    const normalizedEmail = studentPayload.parentEmail ? studentPayload.parentEmail.toLowerCase().trim() : null;
    const trimmedPassword = portalPassword && portalPassword.length > 0 ? portalPassword : undefined;

    if (trimmedPassword) {
      if (!normalizedEmail) {
        return res.status(400).json({
          success: false,
          message: 'Student email address is required when setting a portal login password.',
        });
      }
      if (trimmedPassword.length < 8 || !/[A-Z]/.test(trimmedPassword) || !/[0-9]/.test(trimmedPassword)) {
        return res.status(400).json({
          success: false,
          message: 'Portal password must be at least 8 characters with 1 uppercase letter and 1 number.',
        });
      }
      const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existingUser && existingUser.status === 'ACTIVE') {
        return res.status(400).json({
          success: false,
          message: `A portal login account for ${normalizedEmail} already exists.`,
        });
      }
    }

    const student = await prisma.$transaction(async (tx) => {
      const createdStudent = await tx.student.create({
        data: {
          ...studentPayload,
          registerNo: regNo,
          parentEmail: normalizedEmail,
        },
        include: {
          programme: true,
          batch: true,
          section: true,
        },
      });

      if (trimmedPassword && normalizedEmail) {
        let studentRole = await tx.role.findFirst({ where: { name: 'Student' } });
        if (!studentRole) {
          studentRole = await tx.role.create({
            data: {
              name: 'Student',
              description: 'Student Portal Access',
              isSystem: true,
            },
          });
        }

        const passwordHash = await hashPassword(trimmedPassword);
        const userStatus = studentPayload.status === 'ACTIVE' ? 'ACTIVE' : 'DEACTIVATED';
        const existingUser = await tx.user.findUnique({ where: { email: normalizedEmail } });

        if (existingUser) {
          await tx.user.update({
            where: { id: existingUser.id },
            data: {
              passwordHash,
              fullName: studentPayload.fullName,
              contactNo: studentPayload.contactNo,
              roleId: studentRole.id,
              status: userStatus,
              twoFactorEnabled: false,
            },
          });
        } else {
          await tx.user.create({
            data: {
              email: normalizedEmail,
              passwordHash,
              fullName: studentPayload.fullName,
              contactNo: studentPayload.contactNo,
              roleId: studentRole.id,
              status: userStatus,
              twoFactorEnabled: false,
            },
          });
        }
      }

      return createdStudent;
    });

    return res.status(201).json({
      success: true,
      message: trimmedPassword
        ? `Student registered with Register No: ${student.registerNo} and portal login enabled for ${normalizedEmail}`
        : `Student registered successfully with Register No: ${student.registerNo}`,
      data: student,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// LIST STUDENTS (SUPPORTS OFFSET & CURSOR PAGINATION)
// ----------------------------------------------------
export async function listStudents(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, status, search, page = 1, limit = 50, cursor } = req.query;
    const limitNum = Math.min(Number(limit) || 50, 200);

    const where: any = {};
    if (programmeId) where.programmeId = String(programmeId);
    if (batchId) where.batchId = String(batchId);
    if (sectionId) where.sectionId = String(sectionId);
    if (status) where.status = String(status);
    if (search) {
      where.OR = [
        { fullName: { contains: String(search) } },
        { registerNo: { contains: String(search) } },
        { applicationId: { contains: String(search) } },
      ];
    }

    const queryOptions: any = {
      where,
      include: {
        programme: { select: { id: true, code: true, name: true } },
        batch: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
      orderBy: { id: 'asc' },
      take: limitNum,
    };

    // If cursor is supplied, perform high-speed keyset cursor pagination
    if (cursor) {
      queryOptions.cursor = { id: String(cursor) };
      queryOptions.skip = 1;
    } else {
      queryOptions.skip = (Number(page) - 1) * limitNum;
    }

    const [total, students] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany(queryOptions),
    ]);

    const nextCursor = students.length === limitNum ? students[students.length - 1]?.id : null;

    return res.json({
      success: true,
      data: {
        students,
        pagination: {
          total,
          page: Number(page),
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
          nextCursor,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// UPDATE STUDENT STATUS
// ----------------------------------------------------
export async function updateStudentStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['ACTIVE', 'INACTIVE', 'LONG_ABSENT', 'DISCONTINUED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid student status' });
    }

    const student = await prisma.student.update({
      where: { id },
      data: { status },
    });

    // Synchronize linked student portal login account status when present
    if (student.parentEmail) {
      const targetUserStatus = status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED';
      const linkedUser = await prisma.user.findUnique({
        where: { email: student.parentEmail.toLowerCase() },
        include: { role: true },
      });
      if (linkedUser && linkedUser.role?.name === 'Student') {
        await prisma.user.update({
          where: { id: linkedUser.id },
          data: { status: targetUserStatus },
        });
        if (targetUserStatus !== 'ACTIVE') {
          await prisma.userSession.deleteMany({ where: { userId: linkedUser.id } });
        }
      }
    }

    return res.json({ success: true, message: 'Student status updated', data: student });
  } catch (err) {
    next(err);
  }
}
