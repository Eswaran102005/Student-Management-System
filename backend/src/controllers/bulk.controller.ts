import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { generateSequentialRegNoBatch, validateAcademicHierarchy } from './student.controller';

// ----------------------------------------------------
// 1. BULK STUDENT IMPORT
// ----------------------------------------------------
export async function getStudentImportTemplate(req: Request, res: Response) {
  const csvHeaders = 'fullName,gender,contactNo,parentEmail,parentContactNo,applicationId,institutionName,courseName,schoolLastStudied\n';
  const sampleRow = 'Kavitha Selvam,Female,+91 9876543210,parent.kavitha@example.com,+91 9876543200,APP-2024-9001,Apex College of Higher Education,Bachelor of Computer Applications,National High School\n';

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=student_import_template.csv');
  return res.send(csvHeaders + sampleRow);
}

const rowSchema = z.object({
  fullName: z.string().min(2),
  gender: z.enum(['Male', 'Female', 'Other']).default('Male'),
  contactNo: z.string().min(8),
  parentEmail: z.string().email().optional().or(z.literal('')),
  parentContactNo: z.string().min(8).optional().or(z.literal('')),
  applicationId: z.string().min(2),
  institutionName: z.string().default('Apex College of Higher Education'),
  courseName: z.string().default('Bachelor of Computer Applications'),
  schoolLastStudied: z.string().optional(),
});

export async function previewStudentImport(req: Request, res: Response, next: NextFunction) {
  try {
    const { rows, programmeId, batchId, sectionId } = req.body;

    if (!Array.isArray(rows) || !programmeId || !batchId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'rows array, programmeId, batchId, and sectionId are required',
      });
    }

    await validateAcademicHierarchy(String(programmeId), String(batchId), String(sectionId));

    const validRows: any[] = [];
    const invalidRows: any[] = [];

    // Pre-fetch existing register numbers and application IDs to check duplicates
    const existingStudents = await prisma.student.findMany({
      select: { applicationId: true },
    });
    const existingAppIds = new Set(existingStudents.map((s) => s.applicationId));
    const batchAppIds = new Set<string>();

    rows.forEach((row: any, index: number) => {
      const parsed = rowSchema.safeParse(row);
      if (!parsed.success) {
        invalidRows.push({
          rowNumber: index + 1,
          data: row,
          errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        });
      } else if (existingAppIds.has(parsed.data.applicationId)) {
        invalidRows.push({
          rowNumber: index + 1,
          data: row,
          errors: [`applicationId '${parsed.data.applicationId}' already exists in database`],
        });
      } else if (batchAppIds.has(parsed.data.applicationId)) {
        invalidRows.push({
          rowNumber: index + 1,
          data: row,
          errors: [`applicationId '${parsed.data.applicationId}' is duplicated within this upload`],
        });
      } else {
        batchAppIds.add(parsed.data.applicationId);
        validRows.push({
          rowNumber: index + 1,
          ...parsed.data,
        });
      }
    });

    return res.json({
      success: true,
      data: {
        totalRows: rows.length,
        validCount: validRows.length,
        invalidCount: invalidRows.length,
        validRows,
        invalidRows,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function confirmStudentImport(req: Request, res: Response, next: NextFunction) {
  try {
    const { validRows, programmeId, batchId, sectionId } = req.body;

    if (!Array.isArray(validRows) || !programmeId || !batchId || !sectionId) {
      return res.status(400).json({
        success: false,
        message: 'validRows array, programmeId, batchId, and sectionId are required',
      });
    }

    const { programme: prog } = await validateAcademicHierarchy(
      String(programmeId),
      String(batchId),
      String(sectionId)
    );

    const registerNumbers = await generateSequentialRegNoBatch(
      String(programmeId),
      String(batchId),
      String(sectionId),
      validRows.length
    );

    const createdStudents = await prisma.$transaction(
      validRows.map((row: any, idx: number) =>
        prisma.student.create({
          data: {
            applicationId: row.applicationId,
            registerNo: registerNumbers[idx],
            fullName: row.fullName,
            gender: row.gender,
            contactNo: row.contactNo,
            parentEmail: row.parentEmail || null,
            parentContactNo: row.parentContactNo || null,
            institutionName: row.institutionName || 'Apex College of Higher Education',
            courseName: row.courseName || prog.name,
            schoolLastStudied: row.schoolLastStudied || null,
            status: 'ACTIVE',
            programmeId: String(programmeId),
            batchId: String(batchId),
            sectionId: String(sectionId),
          },
        })
      )
    );

    return res.status(201).json({
      success: true,
      data: {
        importedCount: createdStudents.length,
        students: createdStudents,
      },
      message: `Successfully registered ${createdStudents.length} students with auto-generated Register Numbers`,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. BULK SEMESTER PROMOTION
// ----------------------------------------------------
export async function previewPromotion(req: Request, res: Response, next: NextFunction) {
  try {
    const { fromProgrammeId, fromBatchId, fromSectionId } = req.query;

    const students = await prisma.student.findMany({
      where: {
        programmeId: String(fromProgrammeId),
        batchId: String(fromBatchId),
        sectionId: String(fromSectionId),
        status: 'ACTIVE',
      },
      orderBy: { registerNo: 'asc' },
    });

    return res.json({
      success: true,
      data: {
        count: students.length,
        students,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function executePromotion(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentIds, targetBatchId, targetSectionId } = req.body;

    if (!Array.isArray(studentIds) || !targetBatchId || !targetSectionId) {
      return res.status(400).json({
        success: false,
        message: 'studentIds array, targetBatchId, and targetSectionId are required',
      });
    }

    const targetSection = await prisma.section.findUnique({
      where: { id: String(targetSectionId) },
      include: { batch: true },
    });
    if (!targetSection || targetSection.batchId !== String(targetBatchId)) {
      return res.status(400).json({
        success: false,
        message: 'Target Section does not belong to the selected target Batch',
      });
    }

    const updated = await prisma.student.updateMany({
      where: { id: { in: studentIds } },
      data: {
        batchId: targetBatchId,
        sectionId: targetSectionId,
      },
    });

    return res.json({
      success: true,
      data: updated,
      message: `Promoted ${updated.count} students to next academic term`,
    });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. BULK HOLIDAYS IMPORT
// ----------------------------------------------------
export async function bulkImportHolidays(req: Request, res: Response, next: NextFunction) {
  try {
    const { holidays } = req.body; // array of { name, date, description }

    if (!Array.isArray(holidays)) {
      return res.status(400).json({ success: false, message: 'holidays array is required' });
    }

    let createdCount = 0;
    for (const h of holidays) {
      const d = new Date(h.date);
      d.setHours(0, 0, 0, 0);

      await prisma.holiday.upsert({
        where: { date: d },
        update: { name: h.name, description: h.description },
        create: {
          name: h.name,
          date: d,
          description: h.description,
        },
      });
      createdCount++;
    }

    return res.status(201).json({
      success: true,
      message: `Successfully imported/updated ${createdCount} institutional holidays`,
    });
  } catch (err) {
    next(err);
  }
}
