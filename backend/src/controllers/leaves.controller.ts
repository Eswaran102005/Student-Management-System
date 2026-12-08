import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';

// ----------------------------------------------------
// 1. SEARCH STUDENT FOR LEAVE / LONG ABSENT
// ----------------------------------------------------
export async function searchStudent(req: Request, res: Response, next: NextFunction) {
  try {
    const { query } = req.query;

    if (!query || String(query).trim().length < 1) {
      return res.status(400).json({ success: false, message: 'Search query is required' });
    }

    const searchTerm = String(query).trim();

    const students = await prisma.student.findMany({
      where: {
        OR: [
          { registerNo: { contains: searchTerm } },
          { fullName: { contains: searchTerm } },
          { applicationId: { contains: searchTerm } },
        ],
      },
      include: {
        programme: { select: { id: true, code: true, name: true } },
        batch: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        mlodEntries: { orderBy: { fromDate: 'desc' }, take: 5 },
        longAbsents: { orderBy: { date: 'desc' }, take: 5 },
      },
      take: 20,
    });

    return res.json({ success: true, data: students });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. CREATE ML / OD ENTRY
// ----------------------------------------------------
const mlodSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  type: z.enum(['ML', 'OD']),
  noOfDays: z.number().positive(),
  fromDate: z.string().min(1),
  toDate: z.string().min(1),
  session: z.enum(['FULL', 'FN', 'AN']),
  reason: z.string().optional(),
});

export async function createMLOD(req: Request, res: Response, next: NextFunction) {
  try {
    const data = mlodSchema.parse(req.body);

    // Business Rules:
    // 1. No. of Days = 2 (or more than 1 full day) -> Session selectable as FULL only.
    if (data.noOfDays >= 2 && data.session !== 'FULL') {
      return res.status(400).json({
        success: false,
        message: 'For leaves of 2 or more days, Session must be FULL only.',
      });
    }

    // 2. No. of Days = 0.5 -> Session selectable as FN or AN only.
    if (data.noOfDays === 0.5 && !['FN', 'AN'].includes(data.session)) {
      return res.status(400).json({
        success: false,
        message: 'For half-day leaves (0.5 days), Session must be FN or AN.',
      });
    }

    // 3. No. of Days = 1 -> Session is FULL
    if (data.noOfDays === 1 && data.session !== 'FULL') {
      return res.status(400).json({
        success: false,
        message: 'For 1 full-day leave, Session must be FULL.',
      });
    }

    const from = new Date(data.fromDate);
    const to = new Date(data.toDate);
    if (from.getTime() > to.getTime()) {
      return res.status(400).json({
        success: false,
        message: 'From Date cannot be later than To Date.',
      });
    }

    const student = await prisma.student.findUnique({
      where: { id: data.studentId },
    });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const entry = await prisma.mLODEntry.create({
      data: {
        studentId: data.studentId,
        type: data.type,
        noOfDays: data.noOfDays,
        fromDate: from,
        toDate: to,
        session: data.session,
        reason: data.reason || null,
      },
      include: {
        student: {
          select: { id: true, registerNo: true, fullName: true },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: `${data.type} entry successfully saved for ${student.fullName} (${student.registerNo})`,
      data: entry,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. GET ML/OD ENTRIES FOR STUDENT
// ----------------------------------------------------
export async function getStudentMLOD(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId } = req.params;
    const entries = await prisma.mLODEntry.findMany({
      where: { studentId },
      orderBy: { fromDate: 'desc' },
    });
    return res.json({ success: true, data: entries });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. CREATE LONG ABSENT ENTRY
// ----------------------------------------------------
const longAbsentSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  date: z.string().min(1, 'Date is required'),
  remark: z.string().min(1, 'Remark is required'),
});

export async function createLongAbsent(req: Request, res: Response, next: NextFunction) {
  try {
    const data = longAbsentSchema.parse(req.body);

    const student = await prisma.student.findUnique({
      where: { id: data.studentId },
    });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const targetDate = new Date(data.date);

    // Create LongAbsent record and update Student status to LONG_ABSENT
    const [longAbsent, updatedStudent] = await prisma.$transaction([
      prisma.longAbsent.create({
        data: {
          studentId: data.studentId,
          date: targetDate,
          remark: data.remark,
        },
      }),
      prisma.student.update({
        where: { id: data.studentId },
        data: { status: 'LONG_ABSENT' },
      }),
    ]);

    return res.status(201).json({
      success: true,
      message: `Student ${student.fullName} (${student.registerNo}) marked as Long Absent.`,
      data: {
        longAbsent,
        student: updatedStudent,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 5. GET LONG ABSENT RECORDS FOR STUDENT
// ----------------------------------------------------
export async function getStudentLongAbsent(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId } = req.params;
    const records = await prisma.longAbsent.findMany({
      where: { studentId },
      orderBy: { date: 'desc' },
    });
    return res.json({ success: true, data: records });
  } catch (err) {
    next(err);
  }
}
