import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma';
import PDFDocument from 'pdfkit';
import { withSingleflight } from '../utils/singleflight';

// ----------------------------------------------------
// 1. KPI CARDS
// ----------------------------------------------------
export async function getKPIs(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await withSingleflight('analytics:kpis', 30, async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

      const [totalStudents, todayHeaders, todayMLOD, activeSections] = await Promise.all([
        prisma.student.count({ where: { status: 'ACTIVE' } }),
        prisma.attendanceHeader.findMany({
          where: { date: { gte: today, lt: tomorrow } },
          select: { details: { select: { status: true } } },
        }),
        prisma.mLODEntry.count({
          where: { fromDate: { lte: tomorrow }, toDate: { gte: today } },
        }),
        prisma.section.count(),
      ]);

      let todayPresent = 0;
      let todayAbsent = 0;

      for (const h of todayHeaders) {
        for (const d of h.details) {
          if (d.status === 'PRESENT') todayPresent++;
          if (d.status === 'ABSENT') todayAbsent++;
        }
      }

      const todayTotal = todayPresent + todayAbsent;
      const overallPercentage = todayTotal > 0 ? Math.round((todayPresent / todayTotal) * 1000) / 10 : 0;
      const expectedHoursToday = activeSections * 6;
      const markedHoursToday = todayHeaders.length;
      const pendingHoursToday = Math.max(0, expectedHoursToday - markedHoursToday);

      return {
        overallPercentage,
        markedHoursToday,
        pendingHoursToday,
        absenteesToday: todayAbsent,
        mlodCountToday: todayMLOD,
        totalActiveStudents: totalStudents,
      };
    });

    return res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. 30-DAY ATTENDANCE TREND
// ----------------------------------------------------
export async function getTrendData(req: Request, res: Response, next: NextFunction) {
  try {
    const { days = 30 } = req.query;
    const numDays = Math.min(60, Math.max(7, parseInt(String(days), 10) || 30));

    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - numDays);
    startDate.setHours(0, 0, 0, 0);

    const headers = await prisma.attendanceHeader.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
      },
      include: { details: true },
      orderBy: { date: 'asc' },
    });

    const dateMap = new Map<string, { present: number; absent: number }>();

    // Seed past days
    for (let i = numDays; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0];
      // Skip weekends
      if (d.getDay() !== 0 && d.getDay() !== 6) {
        dateMap.set(key, { present: 0, absent: 0 });
      }
    }

    for (const h of headers) {
      const key = new Date(h.date).toISOString().split('T')[0];
      const entry = dateMap.get(key) || { present: 0, absent: 0 };
      for (const d of h.details) {
        if (d.status === 'PRESENT') entry.present++;
        if (d.status === 'ABSENT') entry.absent++;
      }
      dateMap.set(key, entry);
    }

    const trend = Array.from(dateMap.entries()).map(([date, counts]) => {
      const total = counts.present + counts.absent;
      const percentage = total > 0 ? Math.round((counts.present / total) * 1000) / 10 : 0;
      return {
        date,
        formattedDate: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        percentage,
        present: counts.present,
        absent: counts.absent,
      };
    });

    return res.json({
      success: true,
      data: trend,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. PROGRAMME COMPARISON & SECTION HEATMAP
// ----------------------------------------------------
export async function getHeatmapAndProgrammes(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await withSingleflight('analytics:heatmap', 60, async () => {
      const [programmes, allHeaders] = await Promise.all([
        prisma.programme.findMany({
          include: {
            batches: {
              include: {
                sections: {
                  include: {
                    _count: { select: { students: true } },
                  },
                },
              },
            },
          },
        }),
        // Single batch query eliminates N+1 section header fetches
        prisma.attendanceHeader.findMany({
          select: {
            sectionId: true,
            hour: true,
            details: { select: { status: true } },
          },
        }),
      ]);

      const sectionAgg = new Map<string, Map<number, { present: number; absent: number; total: number }>>();
      for (const hdr of allHeaders) {
        let secMap = sectionAgg.get(hdr.sectionId);
        if (!secMap) {
          secMap = new Map();
          sectionAgg.set(hdr.sectionId, secMap);
        }
        const slot = secMap.get(hdr.hour) || { present: 0, absent: 0, total: 0 };
        for (const ad of hdr.details) {
          slot.total++;
          if (ad.status === 'PRESENT') slot.present++;
          else if (ad.status === 'ABSENT') slot.absent++;
        }
        secMap.set(hdr.hour, slot);
      }

      const programmeStats: any[] = [];
      const sectionStats: any[] = [];
      const heatmapCells: any[] = [];
      const hours = [1, 2, 3, 4, 5, 6];

      for (const prog of programmes) {
        let progPresent = 0;
        let progAbsent = 0;

        for (const batch of prog.batches) {
          for (const sec of batch.sections) {
            const hourCounts = sectionAgg.get(sec.id) || new Map();
            let secPresent = 0;
            let secAbsent = 0;

            for (const slot of hourCounts.values()) {
              secPresent += slot.present;
              secAbsent += slot.absent;
            }

            progPresent += secPresent;
            progAbsent += secAbsent;

            const secTotal = secPresent + secAbsent;
            const secPct = secTotal > 0 ? Math.round((secPresent / secTotal) * 1000) / 10 : 0;

            const sectionFullName = `${prog.code} - ${sec.name}`;
            sectionStats.push({
              sectionId: sec.id,
              sectionName: sectionFullName,
              programme: prog.name,
              totalStudents: sec._count?.students ?? 0,
              percentage: secPct,
            });

            for (const hr of hours) {
              const slot = hourCounts.get(hr);
              const hourPct = slot && slot.total > 0 ? Math.round((slot.present / slot.total) * 1000) / 10 : 0;
              heatmapCells.push({
                section: sectionFullName,
                hour: `Hour ${hr}`,
                hourNumber: hr,
                percentage: hourPct,
              });
            }
          }
        }

        const progTotal = progPresent + progAbsent;
        const progPct = progTotal > 0 ? Math.round((progPresent / progTotal) * 1000) / 10 : 0;

        programmeStats.push({
          id: prog.id,
          code: prog.code,
          name: prog.name,
          percentage: progPct,
        });
      }

      sectionStats.sort((a, b) => b.percentage - a.percentage);
      const topSections = sectionStats.slice(0, 5);
      const bottomSections = [...sectionStats].reverse().slice(0, 5);

      return {
        programmes: programmeStats,
        heatmap: heatmapCells,
        topSections,
        bottomSections,
      };
    });

    return res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. AT-RISK STUDENTS EARLY WARNING
// ----------------------------------------------------
export async function getAtRiskStudents(req: Request, res: Response, next: NextFunction) {
  try {
    const { threshold = 75 } = req.query;
    const minThreshold = parseFloat(String(threshold)) || 75;

    const students = await prisma.student.findMany({
      where: { status: { in: ['ACTIVE', 'LONG_ABSENT'] } },
      include: {
        programme: true,
        batch: true,
        section: true,
        attendanceDetails: {
          include: { header: true },
        },
        mlodEntries: true,
      },
    });

    const atRiskList: any[] = [];

    for (const s of students) {
      let presentHours = 0;
      let absentHours = 0;

      for (const d of s.attendanceDetails) {
        if (d.status === 'PRESENT') presentHours++;
        if (d.status === 'ABSENT') absentHours++;
      }

      const mlodHours = s.mlodEntries.reduce((acc, curr) => acc + (curr.noOfDays * 6), 0);
      const totalHours = presentHours + absentHours;

      // Base percentage calculation (honest 0 when no attendance hours marked yet)
      let currentPercentage = totalHours > 0
        ? Math.round(((presentHours + mlodHours) / totalHours) * 1000) / 10
        : 0;

      if (currentPercentage > 100) currentPercentage = 100;

      // Compute actual recent absent streak from recorded details ordered by header date desc
      const sortedDetails = [...s.attendanceDetails].sort(
        (a, b) => new Date(b.header.date).getTime() - new Date(a.header.date).getTime()
      );
      const absentDaySet = new Set<string>();
      for (const det of sortedDetails) {
        if (det.status === 'ABSENT') {
          absentDaySet.add(new Date(det.header.date).toISOString().split('T')[0]);
        } else {
          break;
        }
      }

      // Risk condition: below threshold (when attendance exists) or marked LONG_ABSENT
      if ((totalHours > 0 && currentPercentage < minThreshold) || s.status === 'LONG_ABSENT') {
        let riskLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
        let reason = '';

        if (s.status === 'LONG_ABSENT' || currentPercentage < 65) {
          riskLevel = 'HIGH';
          reason = s.status === 'LONG_ABSENT' 
            ? 'Marked Long Absent by Department' 
            : `Severe shortage (${currentPercentage}% < 65% critical threshold)`;
        } else if (currentPercentage < 72) {
          riskLevel = 'MEDIUM';
          reason = `Shortage of ${(minThreshold - currentPercentage).toFixed(1)}% to reach ${minThreshold}% regular eligibility`;
        } else {
          riskLevel = 'LOW';
          reason = `Borderline attendance (${currentPercentage}%), at risk of falling into condonation`;
        }

        atRiskList.push({
          id: s.id,
          registerNo: s.registerNo,
          fullName: s.fullName,
          programme: s.programme.name,
          section: s.section.name,
          parentContactNo: s.parentContactNo,
          parentEmail: s.parentEmail,
          attendancePercentage: currentPercentage,
          totalHours,
          presentHours,
          absentHours,
          riskLevel,
          reason,
          consecutiveAbsentDays: absentDaySet.size,
        });
      }
    }

    // Sort by most severe risk first
    atRiskList.sort((a, b) => a.attendancePercentage - b.attendancePercentage);

    return res.json({
      success: true,
      data: {
        threshold: minThreshold,
        count: atRiskList.length,
        students: atRiskList,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 5. ATTENDANCE CALCULATOR ("CAN I TAKE LEAVE?")
// ----------------------------------------------------
export async function calculateAttendanceAdvice(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId, targetThreshold = 75, simulatedLeaveHours = 0 } = req.query;

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'studentId is required' });
    }

    const student = await prisma.student.findUnique({
      where: { id: String(studentId) },
      include: {
        attendanceDetails: true,
        mlodEntries: true,
      },
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    let presentHours = 0;
    let absentHours = 0;
    for (const d of student.attendanceDetails) {
      if (d.status === 'PRESENT') presentHours++;
      if (d.status === 'ABSENT') absentHours++;
    }

    const mlodHours = student.mlodEntries.reduce((acc, curr) => acc + (curr.noOfDays * 6), 0);
    const effectivePresent = presentHours + mlodHours;
    const totalWorkingHours = Math.max(1, presentHours + absentHours);
    const currentPercentage = Math.round((effectivePresent / totalWorkingHours) * 1000) / 10;

    const threshold = parseFloat(String(targetThreshold)) || 75;
    const simLeave = parseInt(String(simulatedLeaveHours), 10) || 0;

    // Projected calculation:
    // P = effectivePresent / (totalWorkingHours + N) >= T
    // Hours that can be missed while staying >= threshold:
    // effectivePresent / (totalWorkingHours + missable) = threshold / 100
    // missable = (effectivePresent * 100 / threshold) - totalWorkingHours
    const rawMissable = Math.floor((effectivePresent * 100) / threshold - totalWorkingHours);
    const hoursCanBeMissed = Math.max(0, rawMissable);

    // Hours needed to reach threshold:
    // (effectivePresent + needed) / (totalWorkingHours + needed) = threshold / 100
    // 100*effectivePresent + 100*needed = threshold*totalWorkingHours + threshold*needed
    // needed*(100 - threshold) = threshold*totalWorkingHours - 100*effectivePresent
    let hoursNeeded = 0;
    if (currentPercentage < threshold) {
      const numerator = (threshold * totalWorkingHours) - (100 * effectivePresent);
      const denominator = 100 - threshold;
      hoursNeeded = Math.ceil(numerator / denominator);
    }

    // Simulated scenario
    const projectedTotal = totalWorkingHours + simLeave;
    const projectedPercentage = Math.round((effectivePresent / projectedTotal) * 1000) / 10;

    let adviceText = '';
    if (currentPercentage >= threshold) {
      adviceText = `You are eligible! You can miss up to ${hoursCanBeMissed} more working hour(s) and still maintain ≥ ${threshold}%.`;
    } else {
      adviceText = `You need to attend the next ${hoursNeeded} consecutive working hour(s) to reach the ${threshold}% eligibility mark.`;
    }

    return res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          registerNo: student.registerNo,
          fullName: student.fullName,
        },
        currentPercentage,
        threshold,
        effectivePresentHours: effectivePresent,
        totalWorkingHours,
        hoursCanBeMissed,
        hoursNeeded,
        simulatedLeaveHours: simLeave,
        projectedPercentage,
        adviceText,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 6. NATURAL LANGUAGE INSIGHTS GENERATOR
// ----------------------------------------------------
export async function generateInsights(req: Request, res: Response, next: NextFunction) {
  try {
    const today = new Date();
    const [activeStudents, longAbsentCount, pendingBoostUps, totalDetails, presentDetails] = await Promise.all([
      prisma.student.count({ where: { status: 'ACTIVE' } }),
      prisma.student.count({ where: { status: 'LONG_ABSENT' } }),
      prisma.boostUpRequest.count({ where: { status: 'PENDING' } }),
      prisma.attendanceDetail.count(),
      prisma.attendanceDetail.count({ where: { status: 'PRESENT' } }),
    ]);

    const overallRate = totalDetails > 0 ? Math.round((presentDetails / totalDetails) * 1000) / 10 : 0;
    const insights: string[] = [
      totalDetails > 0
        ? `Recorded institutional attendance rate across ${totalDetails} marked student-hour entries is ${overallRate}%.`
        : 'No attendance sessions have been recorded yet in this active database.',
      `${activeStudents} active students enrolled across institutional programmes (${longAbsentCount} currently marked Long Absent).`,
      pendingBoostUps > 0
        ? `${pendingBoostUps} Attendance Boost-Up request(s) are currently awaiting Principal review.`
        : 'No pending Attendance Boost-Up requests awaiting Principal review.',
    ];

    return res.json({
      success: true,
      data: {
        generatedAt: today.toISOString(),
        isAiAssisted: Boolean(process.env.GEMINI_API_KEY),
        insights,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 7. STUDENT PROFILE 360 & PDF ATTENDANCE CERTIFICATE
// ----------------------------------------------------
export async function getStudentProfile360(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        programme: true,
        batch: true,
        section: true,
        attendanceDetails: {
          include: {
            header: true,
          },
        },
        mlodEntries: {
          orderBy: { fromDate: 'desc' },
        },
        longAbsents: {
          orderBy: { date: 'desc' },
        },
        boostUpRequests: {
          include: { proforma: true },
          orderBy: { createdAt: 'desc' },
        },
        studentNotes: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    let presentHours = 0;
    let absentHours = 0;
    for (const d of student.attendanceDetails) {
      if (d.status === 'PRESENT') presentHours++;
      if (d.status === 'ABSENT') absentHours++;
    }

    const mlodHours = student.mlodEntries.reduce((acc, curr) => acc + (curr.noOfDays * 6), 0);
    const totalHours = Math.max(1, presentHours + absentHours);
    let percentage = Math.round(((presentHours + mlodHours) / totalHours) * 1000) / 10;
    if (percentage > 100) percentage = 100;

    // Real monthly breakdown derived from actual student AttendanceDetail records
    const monthlyMap = new Map<string, { present: number; absent: number }>();
    for (const ad of student.attendanceDetails) {
      const monthLabel = new Date(ad.header.date).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      });
      const entry = monthlyMap.get(monthLabel) || { present: 0, absent: 0 };
      if (ad.status === 'PRESENT') entry.present++;
      else if (ad.status === 'ABSENT') entry.absent++;
      monthlyMap.set(monthLabel, entry);
    }

    const monthlyBreakdown = Array.from(monthlyMap.entries()).map(([month, data]) => {
      const tot = data.present + data.absent;
      const pct = tot > 0 ? Math.round((data.present / tot) * 1000) / 10 : 0;
      return {
        month,
        percentage: pct,
        present: data.present,
        absent: data.absent,
      };
    });

    // Unified Timeline Events
    const timeline: any[] = [];

    for (const a of student.attendanceDetails.filter((x) => x.status === 'ABSENT').slice(0, 5)) {
      timeline.push({
        type: 'ABSENT',
        date: a.header.date,
        title: `Absent in Hour ${a.header.hour}`,
        description: 'Regular lecture period absence',
      });
    }

    for (const m of student.mlodEntries) {
      timeline.push({
        type: m.type,
        date: m.fromDate,
        title: `${m.type} Entry (${m.noOfDays} day(s) - ${m.session})`,
        description: m.reason,
      });
    }

    for (const l of student.longAbsents) {
      timeline.push({
        type: 'LONG_ABSENT',
        date: l.date,
        title: 'Marked Long Absent',
        description: l.remark,
      });
    }

    for (const b of student.boostUpRequests) {
      timeline.push({
        type: 'BOOST_UP',
        date: b.createdAt,
        title: `Boost Up Request (${b.status})`,
        description: `Requested +${b.percentage}% towards ${b.proforma.name}`,
      });
    }

    timeline.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          registerNo: student.registerNo,
          fullName: student.fullName,
          applicationId: student.applicationId,
          gender: student.gender,
          contactNo: student.contactNo,
          parentContactNo: student.parentContactNo,
          parentEmail: student.parentEmail,
          institutionName: student.institutionName,
          programme: student.programme.name,
          batch: student.batch.name,
          section: student.section.name,
          status: student.status,
        },
        metrics: {
          attendancePercentage: percentage,
          totalHours,
          presentHours,
          absentHours,
          mlodHours,
          eligibilityStatus: percentage >= 75 ? 'REGULAR_ELIGIBLE' : (percentage >= 65 ? 'CONDONATION_REQUIRED' : 'DETENTION_RISK'),
        },
        monthlyBreakdown,
        timeline,
        notes: student.studentNotes,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 8. DOWNLOAD ATTENDANCE CERTIFICATE (PDFKit)
// ----------------------------------------------------
export async function downloadAttendanceCertificate(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;

    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        programme: true,
        batch: true,
        section: true,
        attendanceDetails: true,
        mlodEntries: true,
      },
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    let presentHours = 0;
    let absentHours = 0;
    for (const d of student.attendanceDetails) {
      if (d.status === 'PRESENT') presentHours++;
      if (d.status === 'ABSENT') absentHours++;
    }
    const mlodHours = student.mlodEntries.reduce((acc, curr) => acc + (curr.noOfDays * 6), 0);
    const totalHours = Math.max(1, presentHours + absentHours);
    let percentage = Math.round(((presentHours + mlodHours) / totalHours) * 1000) / 10;
    if (percentage > 100) percentage = 100;

    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Attendance_Certificate_${student.registerNo}.pdf`);

    doc.pipe(res);

    // Decorative Border
    doc.rect(20, 20, doc.page.width - 40, doc.page.height - 40).lineWidth(2).strokeColor('#1E293B').stroke();
    doc.rect(24, 24, doc.page.width - 48, doc.page.height - 48).lineWidth(0.5).strokeColor('#64748B').stroke();

    // Institution Header
    doc.moveDown(1.5);
    doc.fontSize(22).font('Helvetica-Bold').fillColor('#1E293B').text('APEX COLLEGE OF HIGHER EDUCATION', { align: 'center' });
    doc.fontSize(10).font('Helvetica').fillColor('#64748B').text('Affiliated to State University | Accredited Grade "A+"', { align: 'center' });
    doc.text('Office of the Controller of Examinations & Academic Records', { align: 'center' });
    doc.moveDown(1.5);

    // Certificate Title
    doc.fontSize(16).font('Helvetica-Bold').fillColor('#4338CA').text('OFFICIAL ATTENDANCE CERTIFICATE', { align: 'center', underline: true });
    doc.moveDown(1.5);

    // Certificate Body
    doc.fontSize(11).font('Helvetica').fillColor('#334155').lineGap(6);
    doc.text(
      `This is to certify that the student whose academic particulars are given below has maintained the recorded attendance percentage for the current academic session:`
    );
    doc.moveDown(1);

    // Student Info Table
    const startX = 60;
    let currentY = doc.y;
    const rowHeight = 22;

    const details = [
      ['Student Name:', student.fullName],
      ['Register Number:', student.registerNo],
      ['Application ID:', student.applicationId],
      ['Programme / Course:', student.programme.name],
      ['Batch / Academic Term:', `${student.batch.name} (Section ${student.section.name})`],
      ['Total Working Hours to Date:', `${totalHours} Hours`],
      ['Total Hours Attended (Present + ML/OD):', `${presentHours + mlodHours} Hours`],
      ['Overall Cumulative Attendance:', `${percentage}%`],
      ['Academic Eligibility Status:', percentage >= 75 ? 'ELIGIBLE (Regular)' : (percentage >= 65 ? 'CONDONATION ELIGIBLE' : 'SHORTAGE / NOT ELIGIBLE')],
    ];

    for (const [label, val] of details) {
      doc.font('Helvetica-Bold').fillColor('#1E293B').text(label, startX, currentY, { width: 220 });
      doc.font('Helvetica').fillColor('#0F172A').text(val, startX + 220, currentY, { width: 240 });
      currentY += rowHeight;
    }

    doc.y = currentY + 30;

    // QR Verification & Verification seal
    doc.fontSize(9).font('Helvetica-Oblique').fillColor('#64748B').text(
      `Certificate Generated on ${new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}. This document is electronically generated from the institutional Attendance Management System and carries digital validity.`,
      startX,
      doc.y,
      { width: 470, align: 'justify' }
    );

    // Signature Block
    doc.moveDown(4);
    const sigY = doc.y;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#1E293B');
    doc.text('Class In-Charge / HOD', startX, sigY);
    doc.text('Principal / Dean of Academics', startX + 300, sigY);

    doc.font('Helvetica').fontSize(9).fillColor('#64748B');
    doc.text('Department Seal & Signature', startX, sigY + 14);
    doc.text('Apex College of Higher Education', startX + 300, sigY + 14);

    doc.end();
  } catch (err) {
    next(err);
  }
}
