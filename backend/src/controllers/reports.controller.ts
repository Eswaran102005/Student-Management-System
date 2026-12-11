import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma';
import { exportToExcel, exportToPDF } from '../services/export.service';

// ----------------------------------------------------
// 0. CONFIGURABLE ATTENDANCE FORMULA
// (Present Hours + Approved ML/OD Hours) / Total Working Hours * 100
// ----------------------------------------------------
export function calculateAttendancePercentage(
  presentHours: number,
  approvedMLODHours: number,
  totalWorkingHours: number
): number {
  if (totalWorkingHours <= 0) return 100;
  const pct = ((presentHours + approvedMLODHours) / totalWorkingHours) * 100;
  return Math.min(100, Math.max(0, Math.round(pct * 100) / 100));
}

// ----------------------------------------------------
// 1. DAILY ATTENDANCE REPORT
// ----------------------------------------------------
export async function getDailyReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, date, search } = req.query;

    if (!programmeId || !batchId || !sectionId || !date) {
      return res.status(400).json({
        success: false,
        message: 'programmeId, batchId, sectionId, and date are required',
      });
    }

    const targetDate = new Date(String(date));
    targetDate.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);

    // Fetch students
    const studentWhere: any = {
      programmeId: String(programmeId),
      batchId: String(batchId),
      sectionId: String(sectionId),
    };
    if (search) {
      studentWhere.OR = [
        { registerNo: { contains: String(search), mode: 'insensitive' } },
        { fullName: { contains: String(search), mode: 'insensitive' } },
      ];
    }
    const students = await prisma.student.findMany({
      where: studentWhere,
      orderBy: { registerNo: 'asc' },
    });

    // Fetch attendance headers and ML/OD entries for this day
    const [headers, dailyMlodEntries] = await Promise.all([
      prisma.attendanceHeader.findMany({
        where: {
          programmeId: String(programmeId),
          batchId: String(batchId),
          sectionId: String(sectionId),
          date: { gte: targetDate, lt: dayEnd },
        },
        include: { details: true },
        orderBy: { hour: 'asc' },
      }),
      students.length > 0
        ? prisma.mLODEntry.findMany({
            where: {
              studentId: { in: students.map((s) => s.id) },
              fromDate: { lt: dayEnd },
              toDate: { gte: targetDate },
            },
          })
        : Promise.resolve([]),
    ]);

    const isMarked = headers.length > 0;

    // Build student rows with each hour column (supporting both hour1..6 and hours.H1..H6 UI fields)
    const rows = students.map((st) => {
      let presentHours = 0;
      let absentHours = 0;
      const hourStatuses: Record<string, string> = {};
      const hoursObj: Record<string, string> = {};

      for (let h = 1; h <= 6; h++) {
        const header = headers.find((hdr) => hdr.hour === h);
        if (header) {
          const detail = header.details.find((d) => d.studentId === st.id);
          const status = detail ? (detail.status === 'PRESENT' ? 'P' : 'A') : '-';
          hourStatuses[`hour${h}`] = status;
          hoursObj[`H${h}`] = status;
          if (status === 'P') presentHours++;
          if (status === 'A') absentHours++;
        } else {
          hourStatuses[`hour${h}`] = '-';
          hoursObj[`H${h}`] = '-';
        }
      }

      const stMlod = dailyMlodEntries.filter((m) => m.studentId === st.id);
      const mlodHours = stMlod.reduce((acc, m) => acc + (m.session === 'FULL' ? 6 : 3), 0);
      const totalMarkedHours = presentHours + absentHours;
      const percentage = calculateAttendancePercentage(presentHours, mlodHours, totalMarkedHours);

      return {
        id: st.id,
        registerNo: st.registerNo,
        fullName: st.fullName,
        studentStatus: st.status,
        ...hourStatuses,
        hours: hoursObj,
        presentHours,
        absentHours,
        presentCount: presentHours,
        absentCount: absentHours,
        mlodHours,
        totalHours: totalMarkedHours,
        percentage,
        dailyPercentage: percentage,
      };
    });

    return res.json({
      success: true,
      data: {
        date: String(date),
        isMarked,
        totalHoursScheduled: headers.length,
        students: rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// SHARED REPORT COMPUTATION HELPERS (JSON + EXPORTS)
// ----------------------------------------------------
async function computeMonthlyReportData(params: {
  programmeId: string;
  batchId: string;
  sectionId: string;
  month: string;
  search?: string;
}) {
  const { programmeId, batchId, sectionId, month, search } = params;
  const [yearStr, monthStr] = String(month).split('-');
  const year = parseInt(yearStr, 10);
  const monthIndex = parseInt(monthStr, 10) - 1;

  const startDate = new Date(year, monthIndex, 1);
  const endDate = new Date(year, monthIndex + 1, 0, 23, 59, 59);

  const today = new Date();
  const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  let warningMessage: string | null = null;
  if (startDate.getTime() > currentMonthStart.getTime()) {
    warningMessage = `Future month selected (${month}). Future attendance records do not exist.`;
  }

  const activeSemester = await prisma.semester.findFirst({
    where: { isActive: true },
    orderBy: { startDate: 'desc' },
  });
  if (activeSemester) {
    const semStart = new Date(activeSemester.startDate);
    const semStartMonth = new Date(semStart.getFullYear(), semStart.getMonth(), 1);
    if (startDate.getTime() < semStartMonth.getTime()) {
      warningMessage = `Selected month (${month}) is prior to active Semester start (${activeSemester.name}).`;
    }
  }

  const studentWhere: any = { programmeId, batchId, sectionId };
  if (search) {
    studentWhere.OR = [
      { registerNo: { contains: search } },
      { fullName: { contains: search } },
    ];
  }
  const students = await prisma.student.findMany({
    where: studentWhere,
    orderBy: { registerNo: 'asc' },
  });

  const headers = await prisma.attendanceHeader.findMany({
    where: {
      programmeId,
      batchId,
      sectionId,
      date: { gte: startDate, lte: endDate },
    },
    include: { details: true },
  });

  if (headers.length === 0 && !warningMessage) {
    warningMessage = `No daily attendance marked for ${month}. Please ensure daily hour attendance is marked first.`;
  }

  const mlodEntries = await prisma.mLODEntry.findMany({
    where: {
      studentId: { in: students.map((s) => s.id) },
      fromDate: { lte: endDate },
      toDate: { gte: startDate },
    },
  });

  const rows = students.map((st) => {
    let presentCount = 0;
    let absentCount = 0;

    headers.forEach((hdr) => {
      const detail = hdr.details.find((d) => d.studentId === st.id);
      if (detail?.status === 'PRESENT') presentCount++;
      else if (detail?.status === 'ABSENT') absentCount++;
    });

    const stLeaves = mlodEntries.filter((m) => m.studentId === st.id);
    const mlodHours = stLeaves.reduce((acc, curr) => acc + curr.noOfDays * 6, 0);
    const studentWorkingHours = presentCount + absentCount;
    const percentage = calculateAttendancePercentage(presentCount, mlodHours, studentWorkingHours);

    return {
      id: st.id,
      registerNo: st.registerNo,
      fullName: st.fullName,
      studentStatus: st.status,
      totalHours: studentWorkingHours,
      presentHours: presentCount,
      absentHours: absentCount,
      mlodHours,
      percentage,
    };
  });

  return {
    month,
    warningMessage,
    hasRecords: headers.length > 0,
    totalHoursMarked: headers.length,
    students: rows,
  };
}

async function computeSemesterReportData(params: {
  programmeId: string;
  batchId: string;
  sectionId: string;
  semesterId?: string;
  search?: string;
}) {
  const { programmeId, batchId, sectionId, semesterId, search } = params;

  const activeSemester = await prisma.semester.findFirst({
    where: { isActive: true },
    orderBy: { startDate: 'desc' },
  });

  const semester = semesterId
    ? await prisma.semester.findUnique({ where: { id: semesterId } })
    : activeSemester;

  if (!semester) {
    return null;
  }

  const today = new Date();
  const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const semStart = new Date(semester.startDate);
  const semEnd = new Date(semester.endDate);
  const semStartMonth = new Date(semStart.getFullYear(), semStart.getMonth(), 1);

  let warningMessage: string | null = null;
  if (semStartMonth.getTime() > currentMonthStart.getTime()) {
    warningMessage = `Future semester selected (${semester.name}). Future attendance records do not exist.`;
  } else if (
    !semester.isActive ||
    (activeSemester && semEnd.getTime() < new Date(activeSemester.startDate).getTime())
  ) {
    warningMessage = `Previous semester selected (${semester.name}). Viewing prior semester attendance is restricted.`;
  }

  const studentWhere: any = { programmeId, batchId, sectionId };
  if (search) {
    studentWhere.OR = [
      { registerNo: { contains: search } },
      { fullName: { contains: search } },
    ];
  }
  const students = await prisma.student.findMany({
    where: studentWhere,
    orderBy: { registerNo: 'asc' },
  });

  const headers = await prisma.attendanceHeader.findMany({
    where: {
      programmeId,
      batchId,
      sectionId,
      date: { gte: semester.startDate, lte: semester.endDate },
    },
    include: { details: true },
  });

  if (headers.length === 0 && !warningMessage) {
    warningMessage = `No attendance records found for ${semester.name}. Please ensure monthly/daily attendance is marked first.`;
  }

  const mlodEntries = await prisma.mLODEntry.findMany({
    where: {
      studentId: { in: students.map((s) => s.id) },
      fromDate: { lte: semester.endDate },
      toDate: { gte: semester.startDate },
    },
  });

  const rows = students.map((st) => {
    let presentHours = 0;
    let absentHours = 0;

    headers.forEach((hdr) => {
      const detail = hdr.details.find((d) => d.studentId === st.id);
      if (detail?.status === 'PRESENT') presentHours++;
      else if (detail?.status === 'ABSENT') absentHours++;
    });

    const stLeaves = mlodEntries.filter((m) => m.studentId === st.id);
    const mlodHours = stLeaves.reduce((acc, curr) => acc + curr.noOfDays * 6, 0);
    const totalMarkedHours = presentHours + absentHours;
    const percentage = calculateAttendancePercentage(presentHours, mlodHours, totalMarkedHours);

    let proformaCategory = 'Proforma A (Eligible >=75%)';
    if (percentage < 65) {
      proformaCategory = 'Proforma C (Detained <65%)';
    } else if (percentage < 75) {
      proformaCategory = 'Proforma B (Condonation 65-74%)';
    }

    return {
      id: st.id,
      registerNo: st.registerNo,
      fullName: st.fullName,
      studentStatus: st.status,
      totalHours: totalMarkedHours,
      presentHours,
      absentHours,
      mlodHours,
      percentage,
      proformaCategory,
      isEligible: percentage >= 75,
    };
  });

  return {
    semester: { id: semester.id, name: semester.name, isActive: semester.isActive },
    warningMessage,
    totalHoursMarked: headers.length,
    hasRecords: headers.length > 0,
    students: rows,
  };
}

// ----------------------------------------------------
// 2. MONTHLY ATTENDANCE REPORT
// ----------------------------------------------------
export async function getMonthlyReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, month, search } = req.query;

    if (!programmeId || !batchId || !sectionId || !month) {
      return res.status(400).json({
        success: false,
        message: 'programmeId, batchId, sectionId, and month (YYYY-MM) are required',
      });
    }

    const data = await computeMonthlyReportData({
      programmeId: String(programmeId),
      batchId: String(batchId),
      sectionId: String(sectionId),
      month: String(month),
      search: search ? String(search) : undefined,
    });

    return res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. SEMESTER ATTENDANCE REPORT
// ----------------------------------------------------
export async function getSemesterReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, semesterId, search } = req.query;

    if (!programmeId || !batchId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'programmeId, batchId, and sectionId are required',
      });
    }

    const data = await computeSemesterReportData({
      programmeId: String(programmeId),
      batchId: String(batchId),
      sectionId: String(sectionId),
      semesterId: semesterId ? String(semesterId) : undefined,
      search: search ? String(search) : undefined,
    });

    if (!data) {
      return res.status(404).json({ success: false, message: 'Semester not found' });
    }

    return res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. ATTENDANCE BOOST UP REPORT & REQUEST ACTION
// ----------------------------------------------------
export async function getBoostUpReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, proformaId, search, month } = req.query;

    let warningMessage: string | null = null;
    if (month) {
      const [yearStr, monthStr] = String(month).split('-');
      const year = parseInt(yearStr, 10);
      const monthIndex = parseInt(monthStr, 10) - 1;
      const startDate = new Date(year, monthIndex, 1);
      const today = new Date();
      const currentMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);

      if (startDate.getTime() > currentMonthStart.getTime()) {
        warningMessage = `Future month selected (${month}). Future Attendance Boost-up records do not exist.`;
      } else {
        const activeSemester = await prisma.semester.findFirst({
          where: { isActive: true },
          orderBy: { startDate: 'desc' },
        });
        if (activeSemester) {
          const semStart = new Date(activeSemester.startDate);
          const semStartMonth = new Date(semStart.getFullYear(), semStart.getMonth(), 1);
          if (startDate.getTime() < semStartMonth.getTime()) {
            warningMessage = `Selected month (${month}) belongs to a previous semester prior to ${activeSemester.name}.`;
          }
        }
      }
    }

    const where: any = {};
    if (programmeId || batchId || sectionId || search) {
      where.student = {
        ...(programmeId ? { programmeId: String(programmeId) } : {}),
        ...(batchId ? { batchId: String(batchId) } : {}),
        ...(sectionId ? { sectionId: String(sectionId) } : {}),
        ...(search
          ? {
              OR: [
                { registerNo: { contains: String(search) } },
                { fullName: { contains: String(search) } },
              ],
            }
          : {}),
      };
    }
    if (proformaId) where.proformaId = String(proformaId);

    const requests = await prisma.boostUpRequest.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            registerNo: true,
            fullName: true,
            programme: { select: { code: true, name: true } },
            batch: { select: { name: true } },
            section: { select: { name: true } },
          },
        },
        proforma: true,
        approvedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const proformas = await prisma.proforma.findMany({ orderBy: { code: 'asc' } });

    // Compute live attendance metrics for each requested student so Boost-up report fields are populated accurately
    const reqStudentIds = Array.from(new Set(requests.map((r) => r.studentId)));
    const [attDetails, mlodList] = reqStudentIds.length > 0
      ? await Promise.all([
          prisma.attendanceDetail.findMany({
            where: { studentId: { in: reqStudentIds } },
            select: { studentId: true, status: true },
          }),
          prisma.mLODEntry.findMany({
            where: { studentId: { in: reqStudentIds } },
            select: { studentId: true, noOfDays: true },
          }),
        ])
      : [[], []];

    const enrichedRequests = requests.map((r) => {
      const stAtt = attDetails.filter((a) => a.studentId === r.studentId);
      const present = stAtt.filter((a) => a.status === 'PRESENT').length;
      const mlodHrs = mlodList.filter((m) => m.studentId === r.studentId).reduce((acc, m) => acc + m.noOfDays * 6, 0);
      const curPct = calculateAttendancePercentage(present, mlodHrs, stAtt.length);
      const minTarget = r.proforma?.minPercent ?? 75;
      const shortagePct = Math.max(0, Math.round((minTarget - curPct) * 100) / 100);
      return {
        ...r,
        currentPercentage: curPct,
        boostUpPercentage: r.percentage,
        shortagePercentage: shortagePct,
      };
    });

    return res.json({
      success: true,
      data: {
        warningMessage,
        requests: enrichedRequests,
        proformas,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 5. EXPORT HANDLER (PDF & EXCEL)
// ----------------------------------------------------
export async function exportReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { type, format } = req.params; // type: daily|monthly|semester|boost_up, format: pdf|excel
    const query = req.query;

    let title = 'Attendance Report';
    let columns: Array<{ header: string; key: string; width: number }> = [];
    let rows: any[] = [];
    const filename = `${type}_report_${Date.now()}`;

    if (type !== 'boost_up' && (!query.programmeId || !query.batchId || !query.sectionId)) {
      return res.status(400).json({
        success: false,
        message: 'programmeId, batchId, and sectionId are required for attendance exports',
      });
    }

    if (type === 'daily') {
      title = `Daily Attendance Report (${query.date || new Date().toISOString().split('T')[0]})`;
      columns = [
        { header: 'Register No', key: 'registerNo', width: 16 },
        { header: 'Student Name', key: 'fullName', width: 22 },
        { header: 'H1', key: 'hour1', width: 8 },
        { header: 'H2', key: 'hour2', width: 8 },
        { header: 'H3', key: 'hour3', width: 8 },
        { header: 'H4', key: 'hour4', width: 8 },
        { header: 'H5', key: 'hour5', width: 8 },
        { header: 'H6', key: 'hour6', width: 8 },
        { header: 'Present', key: 'presentHours', width: 10 },
        { header: 'Absent', key: 'absentHours', width: 10 },
        { header: '%', key: 'percentage', width: 10 },
      ];

      // Fetch daily rows
      const targetDate = new Date(String(query.date || new Date().toISOString().split('T')[0]));
      targetDate.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(targetDate.getTime() + 24 * 60 * 60 * 1000);

      const studentWhere: any = {
        programmeId: String(query.programmeId),
        batchId: String(query.batchId),
        sectionId: String(query.sectionId),
      };
      if (query.search) {
        studentWhere.OR = [
          { registerNo: { contains: String(query.search), mode: 'insensitive' } },
          { fullName: { contains: String(query.search), mode: 'insensitive' } },
        ];
      }

      const students = await prisma.student.findMany({
        where: studentWhere,
        orderBy: { registerNo: 'asc' },
      });

      const [headers, dailyMlod] = await Promise.all([
        prisma.attendanceHeader.findMany({
          where: {
            programmeId: String(query.programmeId),
            batchId: String(query.batchId),
            sectionId: String(query.sectionId),
            date: { gte: targetDate, lt: dayEnd },
          },
          include: { details: true },
        }),
        students.length > 0
          ? prisma.mLODEntry.findMany({
              where: {
                studentId: { in: students.map((s) => s.id) },
                fromDate: { lt: dayEnd },
                toDate: { gte: targetDate },
              },
            })
          : Promise.resolve([]),
      ]);

      rows = students.map((st) => {
        let present = 0;
        let absent = 0;
        const hrMap: any = {};
        for (let h = 1; h <= 6; h++) {
          const hdr = headers.find((x) => x.hour === h);
          const detail = hdr?.details.find((d) => d.studentId === st.id);
          const stCode = detail ? (detail.status === 'PRESENT' ? 'P' : 'A') : '-';
          hrMap[`hour${h}`] = stCode;
          if (stCode === 'P') present++;
          if (stCode === 'A') absent++;
        }
        const stMlodHrs = dailyMlod
          .filter((m) => m.studentId === st.id)
          .reduce((acc, m) => acc + (m.session === 'FULL' ? 6 : 3), 0);
        return {
          registerNo: st.registerNo,
          fullName: st.fullName,
          ...hrMap,
          presentHours: present,
          absentHours: absent,
          percentage: `${calculateAttendancePercentage(present, stMlodHrs, present + absent)}%`,
        };
      });
    } else if (type === 'monthly') {
      const monthParam = String(query.month || new Date().toISOString().slice(0, 7));
      title = `Monthly Attendance Report (${monthParam})`;
      columns = [
        { header: 'Register No', key: 'registerNo', width: 18 },
        { header: 'Student Name', key: 'fullName', width: 24 },
        { header: 'Present (Hrs)', key: 'presentHours', width: 14 },
        { header: 'Absent (Hrs)', key: 'absentHours', width: 14 },
        { header: 'ML/OD (Hrs)', key: 'mlodHours', width: 14 },
        { header: 'Total (Hrs)', key: 'totalHours', width: 14 },
        { header: 'Attendance %', key: 'percentage', width: 14 },
      ];

      const monthly = await computeMonthlyReportData({
        programmeId: String(query.programmeId),
        batchId: String(query.batchId),
        sectionId: String(query.sectionId),
        month: monthParam,
        search: query.search ? String(query.search) : undefined,
      });

      rows = monthly.students.map((st) => ({
        registerNo: st.registerNo,
        fullName: st.fullName,
        presentHours: st.presentHours,
        absentHours: st.absentHours,
        mlodHours: st.mlodHours,
        totalHours: st.totalHours,
        percentage: `${st.percentage}%`,
      }));
    } else if (type === 'boost_up') {
      title = `Attendance Boost-Up Proforma Report`;
      columns = [
        { header: 'Register No', key: 'registerNo', width: 18 },
        { header: 'Student Name', key: 'fullName', width: 24 },
        { header: 'Proforma', key: 'proformaCategory', width: 24 },
        { header: 'Attendance %', key: 'percentage', width: 14 },
        { header: 'Remarks', key: 'remarks', width: 24 },
        { header: 'Status', key: 'status', width: 14 },
      ];

      const where: any = {};
      if (query.programmeId || query.batchId || query.sectionId || query.search) {
        where.student = {
          ...(query.programmeId ? { programmeId: String(query.programmeId) } : {}),
          ...(query.batchId ? { batchId: String(query.batchId) } : {}),
          ...(query.sectionId ? { sectionId: String(query.sectionId) } : {}),
          ...(query.search
            ? {
                OR: [
                  { registerNo: { contains: String(query.search) } },
                  { fullName: { contains: String(query.search) } },
                ],
              }
            : {}),
        };
      }
      if (query.proformaId) where.proformaId = String(query.proformaId);

      const requests = await prisma.boostUpRequest.findMany({
        where,
        include: {
          student: { select: { registerNo: true, fullName: true } },
          proforma: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      rows = requests.map((r) => ({
        registerNo: r.student.registerNo,
        fullName: r.student.fullName,
        proformaCategory: r.proforma ? `${r.proforma.code} - ${r.proforma.name}` : '-',
        percentage: `${r.percentage}%`,
        remarks: r.remarks || '-',
        status: r.status,
      }));
    } else {
      // Semester export
      const semData = await computeSemesterReportData({
        programmeId: String(query.programmeId),
        batchId: String(query.batchId),
        sectionId: String(query.sectionId),
        semesterId: query.semesterId ? String(query.semesterId) : undefined,
        search: query.search ? String(query.search) : undefined,
      });

      title = `Semester Attendance Summary (${semData?.semester.name || 'Active Semester'})`;
      columns = [
        { header: 'Register No', key: 'registerNo', width: 18 },
        { header: 'Student Name', key: 'fullName', width: 24 },
        { header: 'Present Hours', key: 'presentHours', width: 14 },
        { header: 'Total Hours', key: 'totalHours', width: 14 },
        { header: 'Attendance %', key: 'percentage', width: 14 },
        { header: 'Eligibility Category', key: 'proformaCategory', width: 25 },
      ];

      rows = (semData?.students || []).map((st) => ({
        registerNo: st.registerNo,
        fullName: st.fullName,
        presentHours: st.presentHours,
        totalHours: st.totalHours,
        percentage: `${st.percentage}%`,
        proformaCategory: st.proformaCategory,
      }));
    }

    if (format === 'excel') {
      return exportToExcel(res, title, columns, rows, filename);
    } else {
      return exportToPDF(res, title, columns, rows, filename);
    }
  } catch (err) {
    next(err);
  }
}
