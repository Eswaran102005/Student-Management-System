import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { attendanceRepository } from '../repositories';

function toUtcDayStart(dateInput: string | Date): Date {
  const d = new Date(dateInput);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function getTodayUtcStart(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// ----------------------------------------------------
// 1. GET HOURS STATUS FOR DASHBOARD
// ----------------------------------------------------
export async function getHoursStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, date } = req.query;

    if (!programmeId || !batchId || !sectionId || !date) {
      return res.status(400).json({
        success: false,
        message: 'programmeId, batchId, sectionId, and date are required',
      });
    }

    const targetDate = toUtcDayStart(String(date));
    const dayEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);
    const localDayStart = new Date(String(date));
    localDayStart.setHours(0, 0, 0, 0);
    const today = getTodayUtcStart();

    // Rule 1: Future dates are not selectable
    if (targetDate.getTime() > today.getTime()) {
      return res.status(400).json({
        success: false,
        isFutureDate: true,
        message: 'Future dates are not selectable for marking attendance.',
      });
    }

    // Rule 2: Dates from a previous semester are not selectable
    const activeSemester = await prisma.semester.findFirst({
      where: { isActive: true },
      orderBy: { startDate: 'desc' },
    });

    if (activeSemester) {
      const semStart = toUtcDayStart(activeSemester.startDate);
      if (targetDate.getTime() < semStart.getTime()) {
        return res.status(400).json({
          success: false,
          isPreviousSemester: true,
          message: 'Dates from a previous semester are not selectable.',
        });
      }
    }

    // Rule 3: Check Non-Working Day, Holiday, and explicit DayOrderAllocation.isWorking === false
    const dateMatchWhere = {
      OR: [{ date: { gte: targetDate, lt: dayEnd } }, { date: localDayStart }],
    };
    const [nonWorking, holiday, allocation] = await Promise.all([
      prisma.nonWorkingDay.findFirst({ where: dateMatchWhere }),
      prisma.holiday.findFirst({ where: dateMatchWhere }),
      prisma.dayOrderAllocation.findFirst({ where: dateMatchWhere }),
    ]);

    if (nonWorking || holiday || (allocation && !allocation.isWorking)) {
      return res.json({
        success: true,
        data: {
          date: String(date),
          isNonWorkingDay: true,
          nonWorkingReason:
            nonWorking?.reason || holiday?.name || allocation?.remark || 'Declared Holiday / Non-Working Day',
          dayOrder: null,
          hours: [],
        },
      });
    }

    // Rule 2: Get Day Order for the selected date
    let dayOrder: number | null = null;
    if (allocation) {
      dayOrder = allocation.dayOrder;
    } else {
      const baseTime = activeSemester ? toUtcDayStart(activeSemester.startDate).getTime() : targetDate.getTime();
      const diffDays = Math.max(0, Math.floor((targetDate.getTime() - baseTime) / (1000 * 60 * 60 * 24)));
      dayOrder = (diffDays % 6) + 1;
    }

    // Get mapped hours for this course's configured calendar level (falling back to all configured hours)
    const courseConfig = await prisma.courseCalendarConfig.findFirst({
      where: { programmeId: String(programmeId) },
    });
    const levelHours = courseConfig
      ? await prisma.hourMapping.findMany({
          where: { calendarLevelId: courseConfig.calendarLevelId },
          orderBy: { hourNumber: 'asc' },
        })
      : [];
    const hourMappings = levelHours.length > 0
      ? levelHours
      : await prisma.hourMapping.findMany({ orderBy: { hourNumber: 'asc' } });

    // Fallback default 6 hours if not populated in DB
    const hoursToProcess = hourMappings.length > 0 ? hourMappings : [
      { hourNumber: 1, name: 'Hour 1', startTime: '09:00', endTime: '10:00', sessionType: 'FN' },
      { hourNumber: 2, name: 'Hour 2', startTime: '10:00', endTime: '11:00', sessionType: 'FN' },
      { hourNumber: 3, name: 'Hour 3', startTime: '11:15', endTime: '12:15', sessionType: 'FN' },
      { hourNumber: 4, name: 'Hour 4', startTime: '12:15', endTime: '13:15', sessionType: 'FN' },
      { hourNumber: 5, name: 'Hour 5', startTime: '14:00', endTime: '15:00', sessionType: 'AN' },
      { hourNumber: 6, name: 'Hour 6', startTime: '15:00', endTime: '16:00', sessionType: 'AN' },
    ];

    // Total active students in this section
    const totalStudents = await prisma.student.count({
      where: {
        programmeId: String(programmeId),
        batchId: String(batchId),
        sectionId: String(sectionId),
        status: 'ACTIVE',
      },
    });

    // For each hour, check if attendance is marked
    const hours = await Promise.all(
      hoursToProcess.map(async (h) => {
        const header = await prisma.attendanceHeader.findFirst({
          where: {
            programmeId: String(programmeId),
            batchId: String(batchId),
            sectionId: String(sectionId),
            date: {
              gte: targetDate,
              lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
            },
            hour: h.hourNumber,
          },
          include: {
            markedBy: { select: { id: true, fullName: true, role: { select: { name: true } } } },
            details: { select: { status: true } },
          },
        });

        if (header) {
          const presentCount = header.details.filter((d) => d.status === 'PRESENT').length;
          const absentCount = header.details.filter((d) => d.status === 'ABSENT').length;
          return {
            hourNumber: h.hourNumber,
            name: h.name,
            startTime: h.startTime,
            endTime: h.endTime,
            sessionType: h.sessionType,
            isMarked: true,
            isLocked: header.isLocked,
            markedBy: header.markedBy.fullName,
            markedRole: header.markedBy.role.name,
            markedAt: header.updatedAt,
            presentCount,
            absentCount,
            totalStudents,
          };
        } else {
          return {
            hourNumber: h.hourNumber,
            name: h.name,
            startTime: h.startTime,
            endTime: h.endTime,
            sessionType: h.sessionType,
            isMarked: false,
            isLocked: false,
            markedBy: null,
            markedRole: null,
            markedAt: null,
            presentCount: 0,
            absentCount: 0,
            totalStudents,
          };
        }
      })
    );

    return res.json({
      success: true,
      data: {
        date: String(date),
        dayOrder,
        isNonWorkingDay: false,
        nonWorkingReason: null,
        hours,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. GET STUDENTS FOR ATTENDANCE MARKING SHEET
// ----------------------------------------------------
export async function getSessionStudents(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, date, hour } = req.query;

    if (!programmeId || !batchId || !sectionId || !date || !hour) {
      return res.status(400).json({
        success: false,
        message: 'programmeId, batchId, sectionId, date, and hour are required',
      });
    }

    const targetDate = toUtcDayStart(String(date));
    const dayEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);

    // Fetch active/enrolled students for this placement (excluding DISCONTINUED/INACTIVE)
    const students = await prisma.student.findMany({
      where: {
        programmeId: String(programmeId),
        batchId: String(batchId),
        sectionId: String(sectionId),
        status: { in: ['ACTIVE', 'LONG_ABSENT'] },
      },
      orderBy: { registerNo: 'asc' },
    });

    // Check existing attendance header & details
    const header = await prisma.attendanceHeader.findFirst({
      where: {
        programmeId: String(programmeId),
        batchId: String(batchId),
        sectionId: String(sectionId),
        date: {
          gte: targetDate,
          lt: dayEnd,
        },
        hour: Number(hour),
      },
      include: {
        details: true,
        audits: {
          include: {
            changedBy: { select: { id: true, fullName: true, role: { select: { name: true } } } },
          },
          orderBy: { changedAt: 'desc' },
        },
      },
    });

    const studentIds = students.map((s) => s.id);
    const studentNameMap = new Map(students.map((s) => [s.id, { fullName: s.fullName, registerNo: s.registerNo }]));

    // Check ML/OD entries strictly scoped to section students overlapping targetDate
    const mlodEntries = studentIds.length > 0
      ? await prisma.mLODEntry.findMany({
          where: {
            studentId: { in: studentIds },
            fromDate: { lt: dayEnd },
            toDate: { gte: targetDate },
          },
        })
      : [];
    const mlodMap = new Map<string, typeof mlodEntries[0]>();
    for (const m of mlodEntries) {
      if (!mlodMap.has(m.studentId) || m.session === 'FULL') {
        mlodMap.set(m.studentId, m);
      }
    }

    // Check Long Absent entries
    const longAbsents = studentIds.length > 0
      ? await prisma.longAbsent.findMany({
          where: {
            studentId: { in: studentIds },
          },
        })
      : [];
    const longAbsentMap = new Map(longAbsents.map((la) => [la.studentId, la]));

    // Existing attendance details map
    const detailMap = new Map(header?.details.map((d) => [d.studentId, d.status]) || []);

    const studentRows = students.map((s) => {
      const mlod = mlodMap.get(s.id);
      const isLongAbsent = longAbsentMap.has(s.id) || s.status === 'LONG_ABSENT';
      const existingStatus = detailMap.get(s.id);
      const defaultStatus = existingStatus || (isLongAbsent ? 'ABSENT' : 'PRESENT');

      return {
        id: s.id,
        registerNo: s.registerNo,
        fullName: s.fullName,
        studentStatus: s.status,
        status: defaultStatus,
        isMarked: Boolean(existingStatus),
        hasMLOD: Boolean(mlod),
        mlodType: mlod?.type || null,
        mlodSession: mlod?.session || null,
        isLongAbsent,
      };
    });

    const enrichedAudits = (header?.audits || []).map((a) => ({
      ...a,
      studentName: studentNameMap.get(a.studentId)?.fullName || null,
      studentRegisterNo: studentNameMap.get(a.studentId)?.registerNo || null,
    }));

    return res.json({
      success: true,
      data: {
        hour: Number(hour),
        date: String(date),
        isMarked: Boolean(header),
        isLocked: header?.isLocked || false,
        markedAt: header?.updatedAt || null,
        students: studentRows,
        audits: enrichedAudits,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. SAVE / MODIFY ATTENDANCE (WITH AUDIT TRAIL)
// ----------------------------------------------------
const saveAttendanceSchema = z.object({
  programmeId: z.string().min(1),
  batchId: z.string().min(1),
  sectionId: z.string().min(1),
  date: z.string().min(1),
  hour: z.number().int().min(1).max(12),
  dayOrder: z.number().int().optional(),
  reason: z.string().optional(),
  attendance: z.array(
    z.object({
      studentId: z.string().min(1),
      status: z.enum(['PRESENT', 'ABSENT']),
    })
  ),
});

export async function saveAttendance(req: Request, res: Response, next: NextFunction) {
  try {
    const data = saveAttendanceSchema.parse(req.body);
    const userId = (req as any).user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const targetDate = toUtcDayStart(data.date);
    const dayEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);
    const localDayStart = new Date(data.date);
    localDayStart.setHours(0, 0, 0, 0);
    const today = getTodayUtcStart();

    // Rule 1: Future dates blocked
    if (targetDate.getTime() > today.getTime()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot mark attendance for future dates',
      });
    }

    // Rule 2: Previous semester dates blocked
    const activeSemester = await prisma.semester.findFirst({
      where: { isActive: true },
      orderBy: { startDate: 'desc' },
    });
    if (activeSemester && targetDate.getTime() < toUtcDayStart(activeSemester.startDate).getTime()) {
      return res.status(400).json({
        success: false,
        message: 'Dates from a previous semester are not selectable.',
      });
    }

    // Rule 3: Check Non-Working Day, Holiday, and DayOrderAllocation
    const saveDateMatchWhere = {
      OR: [{ date: { gte: targetDate, lt: dayEnd } }, { date: localDayStart }],
    };
    const [nonWorking, holiday, allocation, validStudents] = await Promise.all([
      prisma.nonWorkingDay.findFirst({ where: saveDateMatchWhere }),
      prisma.holiday.findFirst({ where: saveDateMatchWhere }),
      prisma.dayOrderAllocation.findFirst({ where: saveDateMatchWhere }),
      prisma.student.findMany({
        where: {
          programmeId: data.programmeId,
          batchId: data.batchId,
          sectionId: data.sectionId,
        },
        select: { id: true },
      }),
    ]);

    if (nonWorking || holiday || (allocation && !allocation.isWorking)) {
      return res.status(400).json({
        success: false,
        message: `Cannot mark attendance on Non-Working Day: ${
          nonWorking?.reason || holiday?.name || allocation?.remark || 'Declared Holiday'
        }`,
      });
    }

    const validStudentSet = new Set(validStudents.map((s) => s.id));
    const dedupMap = new Map<string, 'PRESENT' | 'ABSENT'>();
    for (const item of data.attendance) {
      if (!validStudentSet.has(item.studentId)) {
        return res.status(400).json({
          success: false,
          message: `Student ${item.studentId} does not belong to the selected Programme, Batch, and Section`,
        });
      }
      dedupMap.set(item.studentId, item.status);
    }
    const cleanAttendance = Array.from(dedupMap.entries()).map(([studentId, status]) => ({
      studentId,
      status,
    }));

    // Save or update attendance using Repository Layer with atomic concurrency and lock checks
    let result;
    try {
      result = await attendanceRepository.saveOrUpdateAttendance({
        programmeId: data.programmeId,
        batchId: data.batchId,
        sectionId: data.sectionId,
        date: targetDate,
        hour: data.hour,
        dayOrder: data.dayOrder || 1,
        markedById: userId,
        reason: data.reason,
        attendance: cleanAttendance,
      });
    } catch (err: any) {
      if (err.message === 'ATTENDANCE_LOCKED') {
        return res.status(403).json({
          success: false,
          isLocked: true,
          message: 'Attendance for this session is locked. Please submit an attendance correction request.',
        });
      }
      throw err;
    }

    const { header, isUpdate, updatedCount, auditCount } = result;
    const presentCount = cleanAttendance.filter((a) => a.status === 'PRESENT').length;
    const absentCount = cleanAttendance.filter((a) => a.status === 'ABSENT').length;

    return res.json({
      success: true,
      message: isUpdate
        ? `Attendance modified: ${updatedCount} student(s) updated with audit trail.`
        : `Attendance marked successfully for ${cleanAttendance.length} students.`,
      data: {
        headerId: header.id,
        hour: data.hour,
        total: cleanAttendance.length,
        presentCount,
        absentCount,
        auditLogsCreated: auditCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. GET ATTENDANCE AUDIT LOGS FOR AN HOUR
// ----------------------------------------------------
export async function getAttendanceAuditHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const { headerId } = req.params;

    const audits = await prisma.attendanceAudit.findMany({
      where: { attendanceHeaderId: headerId },
      include: {
        changedBy: { select: { id: true, fullName: true, role: { select: { name: true } } } },
      },
      orderBy: { changedAt: 'desc' },
    });

    return res.json({ success: true, data: audits });
  } catch (err) {
    next(err);
  }
}
