import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';

// ----------------------------------------------------
// 1. HOLIDAYS
// ----------------------------------------------------
function toUtcMidnight(val: string | Date): Date {
  const d = new Date(val);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

const holidaySchema = z.object({
  name: z.string().min(1, 'Holiday name is required'),
  date: z.string().transform((str) => toUtcMidnight(str)),
  description: z.string().optional(),
  isRestricted: z.boolean().default(false),
});

export async function listHolidays(req: Request, res: Response, next: NextFunction) {
  try {
    const holidays = await prisma.holiday.findMany({
      orderBy: { date: 'asc' },
    });
    return res.json({ success: true, data: holidays });
  } catch (err) {
    next(err);
  }
}

export async function createHoliday(req: Request, res: Response, next: NextFunction) {
  try {
    const data = holidaySchema.parse(req.body);
    const existing = await prisma.holiday.findUnique({ where: { date: data.date } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'A holiday is already recorded for this date' });
    }

    const holiday = await prisma.holiday.create({ data });

    // Also auto-map as Non-Working Day
    await prisma.nonWorkingDay.upsert({
      where: { date: data.date },
      update: { reason: data.name },
      create: { date: data.date, reason: data.name },
    });

    return res.status(201).json({ success: true, message: 'Holiday created and mapped to non-working days', data: holiday });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. CALENDAR LEVELS
// ----------------------------------------------------
const calendarLevelSchema = z.object({
  name: z.string().min(1, 'Level name is required'),
  code: z.string().min(1, 'Level code is required').toUpperCase(),
  session: z.string().min(1, 'Session is required (e.g. 2024-2025 ODD)'),
  startDate: z.string().transform((str) => new Date(str)),
  endDate: z.string().transform((str) => new Date(str)),
  noOfWorkingDays: z.number().int().min(1),
  noOfWorkingHours: z.number().int().default(6),
  workingDaysPerWeek: z.number().int().min(4).max(7).default(5),
});

export async function listCalendarLevels(req: Request, res: Response, next: NextFunction) {
  try {
    const levels = await prisma.calendarLevel.findMany({
      include: {
        hourMappings: { orderBy: { hourNumber: 'asc' } },
        _count: { select: { configs: true } },
      },
      orderBy: { startDate: 'desc' },
    });
    return res.json({ success: true, data: levels });
  } catch (err) {
    next(err);
  }
}

export async function createCalendarLevel(req: Request, res: Response, next: NextFunction) {
  try {
    const data = calendarLevelSchema.parse(req.body);
    const existing = await prisma.calendarLevel.findUnique({ where: { code: data.code } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Calendar Level code already exists' });
    }

    const level = await prisma.calendarLevel.create({ data });
    return res.status(201).json({ success: true, message: 'Calendar Level created successfully', data: level });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. HOUR MAPPINGS
// ----------------------------------------------------
const hourMappingSchema = z.object({
  calendarLevelId: z.string().min(1, 'Calendar Level is required'),
  hourNumber: z.number().int().min(1).max(12),
  name: z.string().min(1, 'Hour Name is required (e.g. Hour 1)'),
  startTime: z.string().min(1, 'Start Time is required (e.g. 09:00)'),
  endTime: z.string().min(1, 'End Time is required (e.g. 10:00)'),
  sessionType: z.enum(['FN', 'AN', 'FULL']).default('FN'),
});

export async function listHourMappings(req: Request, res: Response, next: NextFunction) {
  try {
    const { calendarLevelId } = req.query;
    const where: any = {};
    if (calendarLevelId) where.calendarLevelId = String(calendarLevelId);

    const hours = await prisma.hourMapping.findMany({
      where,
      include: { calendarLevel: true },
      orderBy: [{ calendarLevelId: 'asc' }, { hourNumber: 'asc' }],
    });
    return res.json({ success: true, data: hours });
  } catch (err) {
    next(err);
  }
}

export async function createHourMapping(req: Request, res: Response, next: NextFunction) {
  try {
    const data = hourMappingSchema.parse(req.body);
    const level = await prisma.calendarLevel.findUnique({ where: { id: data.calendarLevelId } });
    if (!level) {
      return res.status(404).json({ success: false, message: 'Selected Calendar Level not found' });
    }
    if (data.endTime <= data.startTime) {
      return res.status(400).json({ success: false, message: 'End Time must be after Start Time' });
    }
    const existingHour = await prisma.hourMapping.findFirst({
      where: { calendarLevelId: data.calendarLevelId, hourNumber: data.hourNumber },
    });
    if (existingHour) {
      return res.status(400).json({
        success: false,
        message: `Hour ${data.hourNumber} is already mapped for this Calendar Level`,
      });
    }

    const hour = await prisma.hourMapping.create({ data });
    return res.status(201).json({ success: true, message: 'Hour mapping created successfully', data: hour });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. ACTIVITIES & SUB-ACTIVITIES
// ----------------------------------------------------
export async function listActivities(req: Request, res: Response, next: NextFunction) {
  try {
    const activities = await prisma.activity.findMany({
      include: { subActivities: true },
    });
    return res.json({ success: true, data: activities });
  } catch (err) {
    next(err);
  }
}

export async function createActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Activity name is required' });

    const activity = await prisma.activity.create({ data: { name } });
    return res.status(201).json({ success: true, message: 'Activity created successfully', data: activity });
  } catch (err) {
    next(err);
  }
}

export async function createSubActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const { activityId, name } = req.body;
    if (!activityId || !name) {
      return res.status(400).json({ success: false, message: 'Activity ID and name are required' });
    }

    const activity = await prisma.activity.findUnique({ where: { id: String(activityId) } });
    if (!activity) {
      return res.status(404).json({ success: false, message: 'Selected Activity not found' });
    }

    const sub = await prisma.subActivity.create({ data: { activityId, name } });
    return res.status(201).json({ success: true, message: 'Sub-Activity created successfully', data: sub });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 5. NON-WORKING DAYS
// ----------------------------------------------------
export async function listNonWorkingDays(req: Request, res: Response, next: NextFunction) {
  try {
    const days = await prisma.nonWorkingDay.findMany({
      orderBy: { date: 'asc' },
    });
    return res.json({ success: true, data: days });
  } catch (err) {
    next(err);
  }
}

export async function createNonWorkingDay(req: Request, res: Response, next: NextFunction) {
  try {
    const { date, reason } = req.body;
    if (!date || !reason) {
      return res.status(400).json({ success: false, message: 'Date and reason are required' });
    }

    const normalizedDate = toUtcMidnight(date);
    const day = await prisma.nonWorkingDay.upsert({
      where: { date: normalizedDate },
      update: { reason },
      create: { date: normalizedDate, reason },
    });
    return res.status(201).json({ success: true, message: 'Non-working day mapped successfully', data: day });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 6. DAY ORDER ALLOCATION GENERATOR
// ----------------------------------------------------
const generateDayOrdersSchema = z.object({
  semesterId: z.string().min(1, 'Semester is required'),
  totalDayOrders: z.number().int().min(1).max(10).default(6), // Day Order 1..6
  workingDaysPerWeek: z.number().int().min(4).max(7).default(5), // 5 = Mon-Fri, 6 = Mon-Sat
});

export async function generateDayOrders(req: Request, res: Response, next: NextFunction) {
  try {
    const { semesterId, totalDayOrders, workingDaysPerWeek } = generateDayOrdersSchema.parse(req.body);

    const semester = await prisma.semester.findUnique({
      where: { id: semesterId },
    });

    if (!semester) {
      return res.status(404).json({ success: false, message: 'Semester not found' });
    }

    // Fetch all mapped non-working days
    const nonWorkingDays = await prisma.nonWorkingDay.findMany();
    const nonWorkingSet = new Set(
      nonWorkingDays.map((d) => new Date(d.date).toISOString().split('T')[0])
    );

    const start = toUtcMidnight(semester.startDate);
    const end = toUtcMidnight(semester.endDate);
    const current = new Date(start);
    let dayOrderPointer = 1;
    let allocatedCount = 0;

    // Clear existing allocations for this semester
    await prisma.dayOrderAllocation.deleteMany({
      where: { semesterId },
    });

    const allocationsToCreate: Array<{
      semesterId: string;
      date: Date;
      dayOrder: number;
      isWorking: boolean;
      remark: string;
    }> = [];

    while (current <= end) {
      const dateStr = current.toISOString().split('T')[0];
      const dayOfWeek = current.getUTCDay(); // 0 is Sunday, 6 is Saturday

      const isWeekendOff =
        workingDaysPerWeek === 5 ? (dayOfWeek === 0 || dayOfWeek === 6) : dayOfWeek === 0;

      const isNonWorking = isWeekendOff || nonWorkingSet.has(dateStr);

      if (!isNonWorking) {
        allocationsToCreate.push({
          semesterId,
          date: new Date(current),
          dayOrder: dayOrderPointer,
          isWorking: true,
          remark: `Day Order ${dayOrderPointer}`,
        });

        dayOrderPointer = (dayOrderPointer % totalDayOrders) + 1;
        allocatedCount++;
      } else {
        allocationsToCreate.push({
          semesterId,
          date: new Date(current),
          dayOrder: 0,
          isWorking: false,
          remark: isWeekendOff ? (dayOfWeek === 0 ? 'Sunday' : 'Saturday') : 'Declared Holiday',
        });
      }

      current.setUTCDate(current.getUTCDate() + 1);
    }

    if (allocationsToCreate.length > 0) {
      await prisma.dayOrderAllocation.createMany({
        data: allocationsToCreate,
      });
    }

    return res.json({
      success: true,
      message: `Day Orders successfully generated for ${allocatedCount} working days across the semester schedule!`,
      data: { allocatedWorkingDays: allocatedCount },
    });
  } catch (err) {
    next(err);
  }
}

export async function listDayOrders(req: Request, res: Response, next: NextFunction) {
  try {
    const { semesterId, year, month } = req.query;
    const where: any = {};
    if (semesterId) where.semesterId = String(semesterId);
    if (year && month) {
      const y = Number(year);
      const m = Number(month); // 1-12
      if (!isNaN(y) && !isNaN(m) && m >= 1 && m <= 12) {
        where.date = {
          gte: new Date(Date.UTC(y, m - 1, 1)),
          lt: new Date(Date.UTC(y, m, 1)),
        };
      }
    }

    const allocations = await prisma.dayOrderAllocation.findMany({
      where,
      include: { semester: { select: { id: true, name: true } } },
      orderBy: { date: 'asc' },
    });

    return res.json({ success: true, data: allocations });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 7. GET DAY ORDER FOR A SPECIFIC DATE
// ----------------------------------------------------
export async function getDayOrderForDate(req: Request, res: Response, next: NextFunction) {
  try {
    const { date, semesterId } = req.query;
    if (!date) {
      return res.status(400).json({ success: false, message: 'Date is required' });
    }

    const queryDate = new Date(String(date));
    queryDate.setUTCHours(0, 0, 0, 0);

    // 1. Check if it's explicitly a non-working day
    const nonWorking = await prisma.nonWorkingDay.findFirst({
      where: {
        date: {
          gte: queryDate,
          lt: new Date(queryDate.getTime() + 24 * 60 * 60 * 1000),
        },
      },
    });

    if (nonWorking) {
      return res.json({
        success: true,
        data: {
          date: queryDate.toISOString(),
          isWorkingDay: false,
          dayOrder: null,
          reason: nonWorking.reason,
        },
      });
    }

    // 2. Look up in DayOrderAllocation
    const whereClause: any = {
      date: {
        gte: queryDate,
        lt: new Date(queryDate.getTime() + 24 * 60 * 60 * 1000),
      },
    };
    if (semesterId) whereClause.semesterId = String(semesterId);

    const allocation = await prisma.dayOrderAllocation.findFirst({
      where: whereClause,
      include: { semester: true },
    });

    if (allocation) {
      return res.json({
        success: true,
        data: {
          date: queryDate.toISOString(),
          isWorkingDay: allocation.isWorking,
          dayOrder: allocation.isWorking ? allocation.dayOrder : null,
          reason: allocation.remark,
          semesterId: allocation.semesterId,
          semesterName: allocation.semester?.name,
        },
      });
    }

    // Fallback: If not explicitly allocated, derive weekday vs weekend
    const dayOfWeek = queryDate.getUTCDay();
    const isWeekend = dayOfWeek === 0;

    return res.json({
      success: true,
      data: {
        date: queryDate.toISOString(),
        isWorkingDay: !isWeekend,
        dayOrder: !isWeekend ? ((dayOfWeek - 1) % 6) + 1 : null,
        reason: isWeekend ? 'Sunday' : undefined,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 8. WORKING DAY SPLITS BY ACTIVITY
// ----------------------------------------------------
const workingDaySplitSchema = z.object({
  date: z.string().transform((str) => new Date(str)),
  activityId: z.string().min(1, 'Activity is required'),
  description: z.string().optional(),
});

export async function listWorkingDaySplits(req: Request, res: Response, next: NextFunction) {
  try {
    const [splits, activities] = await Promise.all([
      prisma.workingDaySplit.findMany({ orderBy: { date: 'asc' } }),
      prisma.activity.findMany({ include: { subActivities: true } }),
    ]);
    const activityMap = new Map(activities.map((a) => [a.id, a]));
    const enriched = splits.map((s) => ({
      ...s,
      activity: activityMap.get(s.activityId) || null,
    }));
    return res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
}

export async function createWorkingDaySplit(req: Request, res: Response, next: NextFunction) {
  try {
    const data = workingDaySplitSchema.parse(req.body);
    const activity = await prisma.activity.findUnique({ where: { id: data.activityId } });
    if (!activity) {
      return res.status(404).json({ success: false, message: 'Selected activity not found' });
    }
    const split = await prisma.workingDaySplit.create({
      data: {
        date: data.date,
        activityId: data.activityId,
        description: data.description || null,
      },
    });
    return res.status(201).json({
      success: true,
      message: `Working day split saved for ${activity.name}`,
      data: { ...split, activity },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 9. COURSE CALENDAR CONFIGURATION (PROGRAMME -> LEVEL)
// ----------------------------------------------------
const courseCalendarConfigSchema = z.object({
  programmeId: z.string().min(1, 'Programme / Course is required'),
  calendarLevelId: z.string().min(1, 'Calendar Level is required'),
});

export async function listCourseCalendarConfigs(req: Request, res: Response, next: NextFunction) {
  try {
    const [configs, programmes] = await Promise.all([
      prisma.courseCalendarConfig.findMany({
        include: { calendarLevel: true },
      }),
      prisma.programme.findMany({ orderBy: { code: 'asc' } }),
    ]);
    const progMap = new Map(programmes.map((p) => [p.id, p]));
    const enriched = configs.map((c) => ({
      ...c,
      programme: progMap.get(c.programmeId) || null,
    }));
    return res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
}

export async function upsertCourseCalendarConfig(req: Request, res: Response, next: NextFunction) {
  try {
    const data = courseCalendarConfigSchema.parse(req.body);
    const [programme, calendarLevel] = await Promise.all([
      prisma.programme.findUnique({ where: { id: data.programmeId } }),
      prisma.calendarLevel.findUnique({ where: { id: data.calendarLevelId } }),
    ]);
    if (!programme) {
      return res.status(404).json({ success: false, message: 'Selected course/programme not found' });
    }
    if (!calendarLevel) {
      return res.status(404).json({ success: false, message: 'Selected calendar level not found' });
    }

    const existing = await prisma.courseCalendarConfig.findFirst({
      where: { programmeId: data.programmeId },
    });

    const config = existing
      ? await prisma.courseCalendarConfig.update({
          where: { id: existing.id },
          data: { calendarLevelId: data.calendarLevelId },
          include: { calendarLevel: true },
        })
      : await prisma.courseCalendarConfig.create({
          data: {
            programmeId: data.programmeId,
            calendarLevelId: data.calendarLevelId,
          },
          include: { calendarLevel: true },
        });

    return res.status(existing ? 200 : 201).json({
      success: true,
      message: `${programme.code} mapped to ${calendarLevel.name}`,
      data: { ...config, programme },
    });
  } catch (err) {
    next(err);
  }
}
