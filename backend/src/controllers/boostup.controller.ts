import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { calculateAttendancePercentage } from './reports.controller';

const boostUpRequestSchema = z.object({
  studentId: z.string().uuid('Valid Student ID is required'),
  proformaId: z.string().uuid('Valid Proforma ID is required'),
  percentage: z.number().min(0.1, 'Boost up percentage must be at least 0.1%').max(50, 'Max boost up is 50%'),
  remarks: z.string().min(3, 'Justification remark is required (min 3 chars)'),
});

// ----------------------------------------------------
// 1. CREATE BOOST UP REQUEST (STAFF / FACULTY)
// ----------------------------------------------------
export async function createBoostUpRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = boostUpRequestSchema.parse(req.body);
    const userId = (req as any).user?.id;

    // Check student existence
    const student = await prisma.student.findUnique({
      where: { id: validated.studentId },
      include: {
        programme: true,
        batch: true,
        section: true,
      },
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Check proforma existence
    const proforma = await prisma.proforma.findUnique({
      where: { id: validated.proformaId },
    });

    if (!proforma) {
      return res.status(404).json({ success: false, message: 'Proforma not found' });
    }

    // Check for existing pending request
    const existingPending = await prisma.boostUpRequest.findFirst({
      where: {
        studentId: validated.studentId,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      return res.status(400).json({
        success: false,
        message: 'A pending Boost Up request already exists for this student. Await Principal review.',
      });
    }

    // Create the request
    const boostUp = await prisma.boostUpRequest.create({
      data: {
        studentId: validated.studentId,
        proformaId: validated.proformaId,
        percentage: Math.round(validated.percentage * 100) / 100,
        requestedById: userId,
        status: 'PENDING',
        remarks: validated.remarks,
      },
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
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Boost Up request submitted successfully and routed to Principal inbox',
      data: boostUp,
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: err.errors[0]?.message || 'Validation error',
        errors: err.errors,
      });
    }
    next(err);
  }
}

// ----------------------------------------------------
// 2. GET ALL BOOST UP REQUESTS (PRINCIPAL / ADMIN INBOX)
// ----------------------------------------------------
export async function getBoostUpRequests(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, batchId, sectionId, proformaId, status, search } = req.query;

    const where: any = {};

    if (status && status !== 'ALL') {
      where.status = String(status);
    }

    if (proformaId) {
      where.proformaId = String(proformaId);
    }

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
        approvedBy: {
          select: {
            id: true,
            fullName: true,
            email: true,
            role: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Summary counts
    const [total, pending, approved, rejected] = await Promise.all([
      prisma.boostUpRequest.count(),
      prisma.boostUpRequest.count({ where: { status: 'PENDING' } }),
      prisma.boostUpRequest.count({ where: { status: 'APPROVED' } }),
      prisma.boostUpRequest.count({ where: { status: { in: ['REJECTED', 'CANCELLED'] } } }),
    ]);

    const proformas = await prisma.proforma.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });

    return res.json({
      success: true,
      data: {
        requests,
        proformas,
        summary: {
          total,
          pending,
          approved,
          rejected,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. PREVIEW STUDENT BOOST UP METRICS
// ----------------------------------------------------
export async function previewStudentBoostUp(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId } = req.params;

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        programme: true,
        batch: true,
        section: true,
      },
    });

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Fetch student's attendance records
    const attendanceDetails = await prisma.attendanceDetail.findMany({
      where: { studentId },
    });

    const presentCount = attendanceDetails.filter((d) => d.status === 'PRESENT').length;
    const totalMarkedHours = attendanceDetails.length;

    // Fetch approved ML/OD hours
    const mlodEntries = await prisma.mLODEntry.findMany({
      where: { studentId },
    });
    const mlodHours = mlodEntries.reduce((acc, curr) => acc + (curr.noOfDays * 6), 0);

    const currentPercentage = calculateAttendancePercentage(presentCount, mlodHours, totalMarkedHours);

    // Fetch proformas
    const proformas = await prisma.proforma.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });

    const proformaAnalysis = proformas.map((pf) => {
      const shortage = Math.max(0, Math.round((pf.minPercent - currentPercentage) * 100) / 100);
      return {
        proformaId: pf.id,
        code: pf.code,
        name: pf.name,
        minPercent: pf.minPercent,
        maxPercent: pf.maxPercent,
        currentPercentage,
        shortage,
        isCurrentlyEligible: currentPercentage >= pf.minPercent,
        recommendedBoost: shortage,
      };
    });

    return res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          registerNo: student.registerNo,
          fullName: student.fullName,
          programme: student.programme.code,
          batch: student.batch.name,
          section: student.section.name,
        },
        attendance: {
          presentHours: presentCount,
          mlodHours,
          totalHours: totalMarkedHours,
          currentPercentage,
        },
        proformaAnalysis,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. APPROVE BOOST UP REQUEST (PRINCIPAL / ADMIN ONLY)
// ----------------------------------------------------
export async function approveBoostUpRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { remarks } = req.body;
    const userId = (req as any).user?.id;

    const request = await prisma.boostUpRequest.findUnique({
      where: { id },
      include: { student: true, proforma: true },
    });

    if (!request) {
      return res.status(404).json({ success: false, message: 'Boost Up request not found' });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: `Cannot approve request with current status: ${request.status}`,
      });
    }

    const updated = await prisma.boostUpRequest.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedById: userId,
        approvedAt: new Date(),
        remarks: remarks || request.remarks,
      },
      include: {
        student: {
          select: {
            id: true,
            registerNo: true,
            fullName: true,
          },
        },
        proforma: true,
        approvedBy: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    });

    return res.json({
      success: true,
      message: `Boost Up request for ${request.student.fullName} has been approved successfully`,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 5. REJECT / CANCEL BOOST UP REQUEST
// ----------------------------------------------------
export async function rejectBoostUpRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { remarks } = req.body;
    const userId = (req as any).user?.id;

    if (!remarks || remarks.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason / remark is mandatory (min 3 chars)',
      });
    }

    const request = await prisma.boostUpRequest.findUnique({
      where: { id },
      include: { student: true },
    });

    if (!request) {
      return res.status(404).json({ success: false, message: 'Boost Up request not found' });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: `Cannot reject request with status: ${request.status}`,
      });
    }

    const updated = await prisma.boostUpRequest.update({
      where: { id },
      data: {
        status: 'REJECTED',
        approvedById: userId,
        approvedAt: new Date(),
        remarks,
      },
      include: {
        student: true,
        proforma: true,
      },
    });

    return res.json({
      success: true,
      message: `Boost Up request for ${request.student.fullName} has been rejected`,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 6. DELETE BOOST UP REQUEST
// ----------------------------------------------------
export async function deleteBoostUpRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const user = (req as any).user;

    const request = await prisma.boostUpRequest.findUnique({ where: { id } });
    if (!request) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    // Only owner of pending request or admin can delete
    if (request.requestedById !== user.id && user.role !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Only the requesting staff or an Admin can delete this request',
      });
    }

    await prisma.boostUpRequest.delete({ where: { id } });

    return res.json({
      success: true,
      message: 'Boost Up request deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}
