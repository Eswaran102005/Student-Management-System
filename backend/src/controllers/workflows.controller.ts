import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';

// ----------------------------------------------------
// 1. ATTENDANCE CORRECTION REQUESTS
// ----------------------------------------------------
const submitCorrectionSchema = z.object({
  attendanceHeaderId: z.string().min(1),
  reason: z.string().min(3),
  proposedChanges: z.array(
    z.object({
      studentId: z.string().min(1),
      newStatus: z.enum(['PRESENT', 'ABSENT']),
    })
  ),
});

export async function submitCorrectionRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const data = submitCorrectionSchema.parse(req.body);
    const userId = (req as any).user?.id;

    const header = await prisma.attendanceHeader.findUnique({
      where: { id: data.attendanceHeaderId },
      include: { details: true },
    });

    if (!header) {
      return res.status(404).json({ success: false, message: 'Attendance header not found' });
    }

    const correction = await prisma.correctionRequest.create({
      data: {
        attendanceHeaderId: data.attendanceHeaderId,
        requestedById: userId,
        reason: data.reason,
        proposedChanges: JSON.stringify(data.proposedChanges),
        status: 'PENDING',
      },
    });

    return res.status(201).json({
      success: true,
      data: correction,
      message: 'Correction request submitted to Principal/HOD for approval',
    });
  } catch (err) {
    next(err);
  }
}

export async function getCorrectionRequests(req: Request, res: Response, next: NextFunction) {
  try {
    const { status } = req.query;
    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = String(status);
    }

    const requests = await prisma.correctionRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    // Populate header and requester info
    const populated = await Promise.all(
      requests.map(async (r) => {
        const header = await prisma.attendanceHeader.findUnique({
          where: { id: r.attendanceHeaderId },
          include: {
            programme: true,
            section: true,
            details: { include: { student: true } },
          },
        });
        const requester = await prisma.user.findUnique({
          where: { id: r.requestedById },
          select: { id: true, fullName: true, email: true },
        });

        const rawChanges = JSON.parse(r.proposedChanges) as Array<{ studentId: string; newStatus: string }>;
        const detailMap = new Map((header?.details || []).map((d) => [d.studentId, d]));
        const enrichedChanges = rawChanges.map((ch) => {
          const detail = detailMap.get(ch.studentId);
          return {
            ...ch,
            studentName: detail?.student?.fullName || null,
            registerNo: detail?.student?.registerNo || null,
            previousStatus: detail?.status || null,
          };
        });

        return {
          ...r,
          header,
          requester,
          proposedChanges: enrichedChanges,
        };
      })
    );

    return res.json({
      success: true,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

export async function reviewCorrectionRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { action, remarks } = req.body; // 'APPROVE' or 'REJECT'
    const reviewerId = (req as any).user?.id;

    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be APPROVE or REJECT' });
    }

    const correction = await prisma.correctionRequest.findUnique({
      where: { id },
    });

    if (!correction) {
      return res.status(404).json({ success: false, message: 'Correction request not found' });
    }

    if (correction.status !== 'PENDING') {
      return res.status(400).json({ success: false, message: 'Request is already reviewed' });
    }

    if (action === 'APPROVE') {
      const changes: Array<{ studentId: string; newStatus: 'PRESENT' | 'ABSENT' }> = JSON.parse(
        correction.proposedChanges
      );

      const transactionOps: any[] = [];
      for (const change of changes) {
        const existingDetail = await prisma.attendanceDetail.findUnique({
          where: {
            attendanceHeaderId_studentId: {
              attendanceHeaderId: correction.attendanceHeaderId,
              studentId: change.studentId,
            },
          },
        });

        if (existingDetail && existingDetail.status !== change.newStatus) {
          transactionOps.push(
            prisma.attendanceAudit.create({
              data: {
                attendanceHeaderId: correction.attendanceHeaderId,
                studentId: change.studentId,
                previousStatus: existingDetail.status,
                newStatus: change.newStatus,
                changedById: reviewerId,
                reason: `Correction Approved: ${remarks || correction.reason}`,
              },
            })
          );

          transactionOps.push(
            prisma.attendanceDetail.update({
              where: { id: existingDetail.id },
              data: { status: change.newStatus },
            })
          );
        }
      }

      transactionOps.push(
        prisma.correctionRequest.update({
          where: { id },
          data: {
            status: 'APPROVED',
            reviewedById: reviewerId,
            reviewRemarks: remarks || null,
          },
        })
      );

      if (transactionOps.length > 0) {
        await prisma.$transaction(transactionOps);
      }
    } else {
      await prisma.correctionRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          reviewedById: reviewerId,
          reviewRemarks: remarks || null,
        },
      });
    }

    const updated = await prisma.correctionRequest.findUnique({ where: { id } });

    return res.json({
      success: true,
      data: updated,
      message: `Correction request ${action === 'APPROVE' ? 'approved and applied' : 'rejected'}`,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. SUBSTITUTE / PROXY STAFF HANDLING
// ----------------------------------------------------
const assignSubstituteSchema = z.object({
  date: z.string().min(1),
  hour: z.number().int().min(1).max(12),
  originalStaffId: z.string().min(1),
  substituteStaffId: z.string().min(1),
  reason: z.string().optional(),
});

export async function assignSubstitute(req: Request, res: Response, next: NextFunction) {
  try {
    const data = assignSubstituteSchema.parse(req.body);
    const targetDate = new Date(data.date);
    targetDate.setUTCHours(0, 0, 0, 0);

    if (data.originalStaffId === data.substituteStaffId) {
      return res.status(400).json({
        success: false,
        message: 'Substitute staff cannot be the same as original faculty',
      });
    }

    // Check conflict: substitute cannot already have an assignment in the same date and hour
    const conflict = await prisma.substituteAssignment.findFirst({
      where: {
        date: targetDate,
        hour: data.hour,
        substituteStaffId: data.substituteStaffId,
      },
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'Conflict detected: Selected substitute staff is already assigned to another hour on this date',
      });
    }

    const assignment = await prisma.substituteAssignment.upsert({
      where: {
        date_hour_originalStaffId: {
          date: targetDate,
          hour: data.hour,
          originalStaffId: data.originalStaffId,
        },
      },
      update: {
        substituteStaffId: data.substituteStaffId,
        reason: data.reason,
      },
      create: {
        date: targetDate,
        hour: data.hour,
        originalStaffId: data.originalStaffId,
        substituteStaffId: data.substituteStaffId,
        reason: data.reason,
      },
      include: {
        originalStaff: { select: { fullName: true, email: true } },
        substituteStaff: { select: { fullName: true, email: true } },
      },
    });

    return res.status(201).json({
      success: true,
      data: assignment,
      message: 'Proxy staff assigned successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function getSubstitutes(req: Request, res: Response, next: NextFunction) {
  try {
    const { date } = req.query;
    const where: any = {};
    if (date) {
      const d = new Date(String(date));
      d.setUTCHours(0, 0, 0, 0);
      where.date = {
        gte: d,
        lt: new Date(d.getTime() + 24 * 60 * 60 * 1000),
      };
    }

    const list = await prisma.substituteAssignment.findMany({
      where,
      include: {
        originalStaff: { select: { id: true, fullName: true, email: true } },
        substituteStaff: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { date: 'desc' },
    });

    return res.json({
      success: true,
      data: list,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteSubstitute(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const existing = id && id !== 'undefined'
      ? await prisma.substituteAssignment.findUnique({ where: { id } })
      : null;
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Substitute assignment not found' });
    }
    await prisma.substituteAssignment.delete({ where: { id } });
    return res.json({ success: true, message: 'Substitute assignment removed' });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. STUDENT PORTAL & LEAVE REQUEST WITH DOCUMENT
// ----------------------------------------------------
const submitLeaveSchema = z.object({
  studentId: z.string().min(1),
  type: z.enum(['ML', 'OD']),
  fromDate: z.string().min(1),
  toDate: z.string().min(1),
  session: z.enum(['FULL', 'FN', 'AN']).default('FULL'),
  noOfDays: z.number().positive(),
  reason: z.string().min(3),
  documentUrl: z.string().optional(),
});

export async function submitLeaveRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const data = submitLeaveSchema.parse(req.body);

    // Enforce business rules
    if (data.noOfDays >= 2 && data.session !== 'FULL') {
      return res.status(400).json({
        success: false,
        message: 'Leave duration of 2 or more days requires session to be FULL',
      });
    }

    if (data.noOfDays === 0.5 && data.session === 'FULL') {
      return res.status(400).json({
        success: false,
        message: 'Half-day leave (0.5 days) must be FN or AN session',
      });
    }

    const request = await prisma.leaveRequest.create({
      data: {
        studentId: data.studentId,
        type: data.type,
        fromDate: new Date(data.fromDate),
        toDate: new Date(data.toDate),
        session: data.session,
        noOfDays: data.noOfDays,
        reason: data.reason,
        documentUrl: data.documentUrl || null,
        status: 'PENDING',
      },
    });

    return res.status(201).json({
      success: true,
      data: request,
      message: 'Leave application submitted successfully with supporting document proof',
    });
  } catch (err) {
    next(err);
  }
}

export async function getLeaveRequests(req: Request, res: Response, next: NextFunction) {
  try {
    const { status, studentId } = req.query;
    const where: any = {};
    if (status && status !== 'ALL') where.status = String(status);
    if (studentId) where.studentId = String(studentId);

    const requests = await prisma.leaveRequest.findMany({
      where,
      include: {
        student: {
          include: {
            programme: true,
            section: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      success: true,
      data: requests,
    });
  } catch (err) {
    next(err);
  }
}

export async function reviewLeaveRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { action, remarks } = req.body;
    const reviewerId = (req as any).user?.id;

    if (!['APPROVE', 'REJECT'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be APPROVE or REJECT' });
    }

    const leave = await prisma.leaveRequest.findUnique({
      where: { id },
      include: { student: true },
    });

    if (!leave) {
      return res.status(404).json({ success: false, message: 'Leave request not found' });
    }

    if (leave.status !== 'PENDING') {
      return res.status(400).json({ success: false, message: 'Leave request already reviewed' });
    }

    const fromD = new Date(leave.fromDate);
    fromD.setUTCHours(0, 0, 0, 0);
    const toD = new Date(leave.toDate);
    toD.setUTCHours(0, 0, 0, 0);

    const updated = await prisma.$transaction(async (tx) => {
      if (action === 'APPROVE') {
        const overlap = await tx.mLODEntry.findFirst({
          where: {
            studentId: leave.studentId,
            fromDate: { lte: toD },
            toDate: { gte: fromD },
          },
        });
        const conflict =
          overlap && (overlap.session === 'FULL' || leave.session === 'FULL' || overlap.session === leave.session);
        if (!conflict) {
          await tx.mLODEntry.create({
            data: {
              studentId: leave.studentId,
              type: leave.type,
              noOfDays: leave.noOfDays,
              fromDate: fromD,
              toDate: toD,
              session: leave.session,
              reason: `Approved Online Leave: ${leave.reason}`,
            },
          });
        }
      }

      return tx.leaveRequest.update({
        where: { id },
        data: {
          status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
          reviewedById: reviewerId,
          remarks: remarks || null,
        },
      });
    });

    return res.json({
      success: true,
      data: updated,
      message: `Leave request ${action === 'APPROVE' ? 'approved and converted to official ML/OD entry' : 'rejected'}`,
    });
  } catch (err) {
    next(err);
  }
}

export async function getStudentPortalData(req: Request, res: Response, next: NextFunction) {
  try {
    let targetStudentId = req.params.studentId;
    if (!targetStudentId || targetStudentId === 'me') {
      targetStudentId = (req as any).userScope?.studentId || '';
    }

    if (!targetStudentId) {
      return res.status(404).json({
        success: false,
        message: 'No linked student profile found for this account.',
      });
    }

    const student = await prisma.student.findUnique({
      where: { id: targetStudentId },
      include: {
        programme: true,
        batch: true,
        section: true,
        attendanceDetails: { include: { header: true } },
        mlodEntries: true,
        leaveRequests: { orderBy: { createdAt: 'desc' } },
        boostUpRequests: { include: { proforma: true } },
      },
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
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

    return res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          fullName: student.fullName,
          registerNo: student.registerNo,
          programme: student.programme.name,
          section: student.section.name,
        },
        metrics: {
          percentage,
          totalHours,
          presentHours,
          mlodHours,
          absentHours,
        },
        leaveRequests: student.leaveRequests,
        boostUpStatus: student.boostUpRequests[0] || null,
      },
    });
  } catch (err) {
    next(err);
  }
}
