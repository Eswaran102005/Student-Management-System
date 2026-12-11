import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import NotificationService from '../services/notification.service';

// ----------------------------------------------------
// 1. SEARCH STUDENT FOR LEAVE / LONG ABSENT
// ----------------------------------------------------
export async function searchStudent(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user;
    const isAdmin = ['Admin', 'Super Admin'].includes(user?.roleName || '');
    const canViewLeaves =
      Boolean(user?.permissions?.ML_OD?.canView) ||
      Boolean(user?.permissions?.LONG_ABSENT?.canView) ||
      Boolean(user?.permissions?.BOOST_UP?.canView);

    if (!isAdmin && !canViewLeaves) {
      return res.status(403).json({
        success: false,
        message: 'Access Denied: Insufficient permissions to search student records.',
      });
    }

    const { query } = req.query;

    if (!query || String(query).trim().length < 1) {
      return res.status(400).json({ success: false, message: 'Search query is required' });
    }

    const searchTerm = String(query).trim();

    const students = await prisma.student.findMany({
      where: {
        OR: [
          { registerNo: { contains: searchTerm, mode: 'insensitive' } },
          { fullName: { contains: searchTerm, mode: 'insensitive' } },
          { applicationId: { contains: searchTerm, mode: 'insensitive' } },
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

    // Validate discrete multiples of 0.5 (>= 1 must be whole days)
    if (data.noOfDays !== 0.5 && !Number.isInteger(data.noOfDays)) {
      return res.status(400).json({
        success: false,
        message: 'Leave duration must be 0.5 days or a whole number of days.',
      });
    }

    const from = new Date(data.fromDate);
    from.setUTCHours(0, 0, 0, 0);
    const to = new Date(data.toDate);
    to.setUTCHours(0, 0, 0, 0);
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

    // Duplicate / overlapping date-session check
    const overlapping = await prisma.mLODEntry.findMany({
      where: {
        studentId: data.studentId,
        fromDate: { lte: to },
        toDate: { gte: from },
      },
    });

    const hasSessionConflict = overlapping.some(
      (entry) => entry.session === 'FULL' || data.session === 'FULL' || entry.session === data.session
    );

    if (hasSessionConflict) {
      return res.status(409).json({
        success: false,
        message: 'An overlapping ML/OD entry already exists for this student on the selected dates/session.',
      });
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

export async function updateMLOD(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { type, noOfDays, fromDate, toDate, session, reason } = req.body;

    const existing = await prisma.mLODEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'ML/OD entry not found' });
    }

    const nextDays = noOfDays !== undefined ? Number(noOfDays) : existing.noOfDays;
    const nextSession = (session || existing.session) as 'FULL' | 'FN' | 'AN';
    if (nextDays >= 2 && nextSession !== 'FULL') {
      return res.status(400).json({ success: false, message: 'For leaves of 2 or more days, Session must be FULL only.' });
    }
    if (nextDays === 0.5 && !['FN', 'AN'].includes(nextSession)) {
      return res.status(400).json({ success: false, message: 'For half-day leaves (0.5 days), Session must be FN or AN.' });
    }
    if (nextDays === 1 && nextSession !== 'FULL') {
      return res.status(400).json({ success: false, message: 'For 1 full-day leave, Session must be FULL.' });
    }

    const from = fromDate ? new Date(fromDate) : existing.fromDate;
    from.setUTCHours(0, 0, 0, 0);
    const to = toDate ? new Date(toDate) : existing.toDate;
    to.setUTCHours(0, 0, 0, 0);
    if (from.getTime() > to.getTime()) {
      return res.status(400).json({ success: false, message: 'From Date cannot be later than To Date.' });
    }

    const updated = await prisma.mLODEntry.update({
      where: { id },
      data: {
        type: type || existing.type,
        noOfDays: nextDays,
        fromDate: from,
        toDate: to,
        session: nextSession,
        reason: reason !== undefined ? reason : existing.reason,
      },
    });

    return res.json({ success: true, message: 'ML/OD entry updated successfully', data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteMLOD(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const existing = await prisma.mLODEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'ML/OD entry not found' });
    }
    await prisma.mLODEntry.delete({ where: { id } });
    return res.json({ success: true, message: 'ML/OD entry removed successfully' });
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
    targetDate.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);
    const nowUtc = new Date();
    nowUtc.setUTCHours(23, 59, 59, 999);

    if (targetDate.getTime() > nowUtc.getTime()) {
      return res.status(400).json({
        success: false,
        message: 'Long Absent effective date cannot be in the future.',
      });
    }

    const [dupEntry, activeLeaveOnDate, presentOnDate] = await Promise.all([
      prisma.longAbsent.findFirst({
        where: {
          studentId: data.studentId,
          date: { gte: targetDate, lt: dayEnd },
        },
      }),
      prisma.mLODEntry.findFirst({
        where: {
          studentId: data.studentId,
          fromDate: { lt: dayEnd },
          toDate: { gte: targetDate },
        },
      }),
      prisma.attendanceDetail.findFirst({
        where: {
          studentId: data.studentId,
          status: 'PRESENT',
          header: { date: { gte: targetDate, lt: dayEnd } },
        },
      }),
    ]);

    if (dupEntry) {
      return res.status(409).json({
        success: false,
        message: 'A Long Absent record already exists for this student on the selected date.',
      });
    }

    if (activeLeaveOnDate) {
      return res.status(400).json({
        success: false,
        message: `Cannot flag Long Absent: Student has an approved ${activeLeaveOnDate.type} entry covering this date.`,
      });
    }

    if (presentOnDate) {
      return res.status(400).json({
        success: false,
        message: 'Cannot flag Long Absent: Student was marked PRESENT on this date.',
      });
    }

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

    if (student.parentEmail) {
      const targetUser = await prisma.user.findUnique({
        where: { email: student.parentEmail.toLowerCase() },
        select: { id: true },
      });
      NotificationService.dispatch({
        userId: targetUser?.id,
        recipient: student.parentEmail,
        channel: 'IN_APP',
        templateCode: 'LONG_ABSENT_ALERT',
        notificationType: 'ATTENDANCE',
        title: 'Long Absent Alert',
        message: `${student.fullName} (${student.registerNo}) has been flagged Long Absent effective ${targetDate.toISOString().split('T')[0]}. Remark: ${data.remark}`,
        relatedEntityId: longAbsent.id,
        relatedEntityType: 'LongAbsent',
      }).catch(() => {});
    }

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
