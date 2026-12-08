import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { attendanceRepository } from '../repositories';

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

    const targetDate = new Date(String(date));
    targetDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Rule 1: Future dates are not selectable
    if (targetDate.getTime() > today.getTime()) {
      return res.status(400).json({
        success: false,
        isFutureDate: true,
        message: 'Future dates are not selectable for marking attendance.',
      });
    }

    // Rule 2: Dates from a previous semester are not selectable
    // Find active semester
    const activeSemester = await prisma.semester.findFirst({
      where: { isActive: true },
      orderBy: { startDate: 'desc' },
    });

    if (activeSemester) {
      const semStart = new Date(activeSemester.startDate);
      semStart.setHours(0, 0, 0, 0);
      if (targetDate.getTime() < semStart.getTime()) {
        return res.status(400).json({
          success: false,
          isPreviousSemester: true,
          message: 'Dates from a previous semester are not selectable.',
        });
      }
    }

    // Rule 3: Check Non-Working Day and Holiday
    const [nonWorking, holiday] = await Promise.all([
      prisma.nonWorkingDay.findFirst({
        where: {
          date: {
            gte: targetDate,
            lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
          },
        },
      }),
      prisma.holiday.findFirst({
        where: {
          date: {
            gte: targetDate,
            lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
          },
        },
      }),
    ]);

    if (nonWorking || holiday) {
      return res.json({
        success: true,
        data: {
          date: String(date),
          isNonWorkingDay: true,
          nonWorkingReason: nonWorking?.reason || holiday?.name || 'Declared Holiday / Non-Working Day',
          dayOrder: null,
          hours: [],
        },
      });
    }

    // Rule 2: Get Day Order for the selected date
    let dayOrder: number | null = null;
    const allocation = await prisma.dayOrderAllocation.findFirst({
      where: {
        date: {
          gte: targetDate,
          lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
        },
      },
    });

    if (allocation) {
      dayOrder = allocation.dayOrder;
    } else {
      // Calculate dynamic Day Order (1..6) if not pre-allocated
      const diffDays = Math.floor((targetDate.getTime() - (activeSemester ? new Date(activeSemester.startDate).getTime() : targetDate.getTime())) / (1000 * 60 * 60 * 24));
      dayOrder = ((diffDays % 6) + 1);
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

    const targetDate = new Date(String(date));
    targetDate.setHours(0, 0, 0, 0);

    // Fetch active students for this placement
    const students = await prisma.student.findMany({
      where: {
        programmeId: String(programmeId),
        batchId: String(batchId),
        sectionId: String(sectionId),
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
          lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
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

    // Check ML/OD entries for this date
    const mlodEntries = await prisma.mLODEntry.findMany({
      where: {
        fromDate: { lte: targetDate },
        toDate: { gte: targetDate },
      },
    });
    const mlodMap = new Map(mlodEntries.map((m) => [m.studentId, m]));

    // Check Long Absent entries
    const longAbsents = await prisma.longAbsent.findMany({
      where: {
        studentId: { in: students.map((s) => s.id) },
      },
    });
    const longAbsentMap = new Map(longAbsents.map((la) => [la.studentId, la]));

    // Existing attendance details map
    const detailMap = new Map(header?.details.map((d) => [d.studentId, d.status]) || []);

    const studentRows = students.map((s) => {
      const mlod = mlodMap.get(s.id);
      const isLongAbsent = longAbsentMap.has(s.id) || s.status === 'LONG_ABSENT';
      const existingStatus = detailMap.get(s.id);

      return {
        id: s.id,
        registerNo: s.registerNo,
        fullName: s.fullName,
        studentStatus: s.status,
        // If already marked, use saved status; otherwise default to PRESENT
        status: existingStatus || 'PRESENT',
        isMarked: Boolean(existingStatus),
        hasMLOD: Boolean(mlod),
        mlodType: mlod?.type || null,
        mlodSession: mlod?.session || null,
        isLongAbsent,
      };
    });

    return res.json({
      success: true,
      data: {
        hour: Number(hour),
        date: String(date),
        isMarked: Boolean(header),
        isLocked: header?.isLocked || false,
        markedAt: header?.updatedAt || null,
        students: studentRows,
        audits: header?.audits || [],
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

    const targetDate = new Date(data.date);
    targetDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Rule: Future dates blocked
    if (targetDate.getTime() > today.getTime()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot mark attendance for future dates',
      });
    }

    // Check Non-Working Day
    const nonWorking = await prisma.nonWorkingDay.findFirst({
      where: {
        date: {
          gte: targetDate,
          lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
        },
      },
    });
    if (nonWorking) {
      return res.status(400).json({
        success: false,
        message: `Cannot mark attendance on Non-Working Day: ${nonWorking.reason}`,
      });
    }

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
        attendance: data.attendance,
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
    const presentCount = data.attendance.filter((a) => a.status === 'PRESENT').length;
    const absentCount = data.attendance.filter((a) => a.status === 'ABSENT').length;

    return res.json({
      success: true,
      message: isUpdate
        ? `Attendance modified: ${updatedCount} student(s) updated with audit trail.`
        : `Attendance marked successfully for ${data.attendance.length} students.`,
      data: {
        headerId: header.id,
        hour: data.hour,
        total: data.attendance.length,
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
