import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { masterRepository } from '../repositories';

// ----------------------------------------------------
// 1. ACADEMIC YEAR
// ----------------------------------------------------
const academicYearSchema = z.object({
  name: z.string().min(1, 'Name is required (e.g., 2024-2025)'),
  startDate: z.string().transform((str) => new Date(str)),
  endDate: z.string().transform((str) => new Date(str)),
  isActive: z.boolean().default(true),
});

export async function listAcademicYears(req: Request, res: Response, next: NextFunction) {
  try {
    const { search, isActive } = req.query;
    const where: any = {};
    if (search) where.name = { contains: String(search) };
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const years = await prisma.academicYear.findMany({
      where,
      include: {
        _count: { select: { semesters: true } },
      },
      orderBy: { startDate: 'desc' },
    });
    return res.json({ success: true, data: years });
  } catch (err) {
    next(err);
  }
}

export async function createAcademicYear(req: Request, res: Response, next: NextFunction) {
  try {
    const data = academicYearSchema.parse(req.body);
    const existing = await prisma.academicYear.findUnique({ where: { name: data.name } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Academic Year already exists' });
    }

    const year = await prisma.academicYear.create({ data });
    return res.status(201).json({ success: true, message: 'Academic Year created successfully', data: year });
  } catch (err) {
    next(err);
  }
}

export async function updateAcademicYear(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, startDate, endDate, isActive } = req.body;
    const data: any = {};
    if (name) data.name = name;
    if (startDate) data.startDate = new Date(startDate);
    if (endDate) data.endDate = new Date(endDate);
    if (isActive !== undefined) data.isActive = isActive;

    const year = await prisma.academicYear.update({ where: { id }, data });
    return res.json({ success: true, message: 'Academic Year updated successfully', data: year });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 2. PROGRAMME / COURSE
// ----------------------------------------------------
const programmeSchema = z.object({
  code: z.string().min(1, 'Programme Code is required (e.g., BCA)').toUpperCase(),
  name: z.string().min(1, 'Programme Name is required'),
  department: z.string().optional(),
  isActive: z.boolean().default(true),
});

export async function listProgrammes(req: Request, res: Response, next: NextFunction) {
  try {
    const { search, isActive } = req.query;
    const where: any = {};
    if (search) {
      where.OR = [
        { code: { contains: String(search) } },
        { name: { contains: String(search) } },
      ];
    }
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const programmes = await prisma.programme.findMany({
      where,
      include: {
        _count: { select: { batches: true, students: true } },
      },
      orderBy: { code: 'asc' },
    });
    return res.json({ success: true, data: programmes });
  } catch (err) {
    next(err);
  }
}

export async function createProgramme(req: Request, res: Response, next: NextFunction) {
  try {
    const data = programmeSchema.parse(req.body);
    const existing = await prisma.programme.findUnique({ where: { code: data.code } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Programme code already exists' });
    }

    const prog = await prisma.programme.create({ data });
    return res.status(201).json({ success: true, message: 'Programme created successfully', data: prog });
  } catch (err) {
    next(err);
  }
}

export async function updateProgramme(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, department, isActive } = req.body;
    const data: any = {};
    if (name) data.name = name;
    if (department !== undefined) data.department = department;
    if (isActive !== undefined) data.isActive = isActive;

    const prog = await prisma.programme.update({ where: { id }, data });
    return res.json({ success: true, message: 'Programme updated successfully', data: prog });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 3. BATCH
// ----------------------------------------------------
const batchSchema = z.object({
  name: z.string().min(1, 'Batch name is required (e.g., 2024-2027)'),
  programmeId: z.string().min(1, 'Programme is required'),
  isActive: z.boolean().default(true),
});

export async function listBatches(req: Request, res: Response, next: NextFunction) {
  try {
    const { programmeId, search, isActive } = req.query;
    const where: any = {};
    if (programmeId) where.programmeId = String(programmeId);
    if (search) where.name = { contains: String(search) };
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const batches = await prisma.batch.findMany({
      where,
      include: {
        programme: { select: { id: true, code: true, name: true } },
        _count: { select: { sections: true, students: true } },
      },
      orderBy: { name: 'desc' },
    });
    return res.json({ success: true, data: batches });
  } catch (err) {
    next(err);
  }
}

export async function createBatch(req: Request, res: Response, next: NextFunction) {
  try {
    const data = batchSchema.parse(req.body);
    const existing = await prisma.batch.findUnique({
      where: {
        programmeId_name: {
          programmeId: data.programmeId,
          name: data.name,
        },
      },
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Batch already exists for this Programme' });
    }

    const batch = await prisma.batch.create({
      data,
      include: { programme: true },
    });
    return res.status(201).json({ success: true, message: 'Batch created successfully', data: batch });
  } catch (err) {
    next(err);
  }
}

export async function updateBatch(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, isActive } = req.body;
    const data: any = {};
    if (name) data.name = name;
    if (isActive !== undefined) data.isActive = isActive;

    const batch = await prisma.batch.update({
      where: { id },
      data,
      include: { programme: true },
    });
    return res.json({ success: true, message: 'Batch updated successfully', data: batch });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 4. SEMESTER (Tied to Academic Year)
// ----------------------------------------------------
const semesterSchema = z.object({
  academicYearId: z.string().min(1, 'Academic Year is required'),
  semesterNumber: z.number().int().min(1).max(8),
  name: z.string().min(1, 'Semester name is required'),
  startDate: z.string().transform((str) => new Date(str)),
  endDate: z.string().transform((str) => new Date(str)),
  isActive: z.boolean().default(true),
});

export async function listSemesters(req: Request, res: Response, next: NextFunction) {
  try {
    const { academicYearId, isActive } = req.query;
    const where: any = {};
    if (academicYearId) where.academicYearId = String(academicYearId);
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const semesters = await prisma.semester.findMany({
      where,
      include: {
        academicYear: { select: { id: true, name: true } },
      },
      orderBy: [{ academicYear: { startDate: 'desc' } }, { semesterNumber: 'asc' }],
    });
    return res.json({ success: true, data: semesters });
  } catch (err) {
    next(err);
  }
}

export async function createSemester(req: Request, res: Response, next: NextFunction) {
  try {
    const data = semesterSchema.parse(req.body);
    const existing = await prisma.semester.findUnique({
      where: {
        academicYearId_semesterNumber: {
          academicYearId: data.academicYearId,
          semesterNumber: data.semesterNumber,
        },
      },
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'This Semester number already exists for the selected Academic Year',
      });
    }

    const semester = await prisma.semester.create({
      data,
      include: { academicYear: true },
    });
    return res.status(201).json({ success: true, message: 'Semester created successfully', data: semester });
  } catch (err) {
    next(err);
  }
}

export async function updateSemester(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, startDate, endDate, isActive } = req.body;
    const data: any = {};
    if (name) data.name = name;
    if (startDate) data.startDate = new Date(startDate);
    if (endDate) data.endDate = new Date(endDate);
    if (isActive !== undefined) data.isActive = isActive;

    const semester = await prisma.semester.update({
      where: { id },
      data,
      include: { academicYear: true },
    });
    return res.json({ success: true, message: 'Semester updated successfully', data: semester });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 5. SECTION
// ----------------------------------------------------
const sectionSchema = z.object({
  batchId: z.string().min(1, 'Batch is required'),
  name: z.string().min(1, 'Section name is required (e.g., Section A)'),
  isActive: z.boolean().default(true),
});

export async function listSections(req: Request, res: Response, next: NextFunction) {
  try {
    const { batchId, search, isActive } = req.query;
    const where: any = {};
    if (batchId) where.batchId = String(batchId);
    if (search) where.name = { contains: String(search) };
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const sections = await prisma.section.findMany({
      where,
      include: {
        batch: {
          include: {
            programme: { select: { id: true, code: true, name: true } },
          },
        },
        _count: { select: { students: true } },
      },
      orderBy: { name: 'asc' },
    });
    return res.json({ success: true, data: sections });
  } catch (err) {
    next(err);
  }
}

export async function createSection(req: Request, res: Response, next: NextFunction) {
  try {
    const data = sectionSchema.parse(req.body);
    const existing = await prisma.section.findUnique({
      where: {
        batchId_name: {
          batchId: data.batchId,
          name: data.name,
        },
      },
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Section name already exists for this Batch' });
    }

    const section = await prisma.section.create({
      data,
      include: { batch: { include: { programme: true } } },
    });
    return res.status(201).json({ success: true, message: 'Section created successfully', data: section });
  } catch (err) {
    next(err);
  }
}

export async function updateSection(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    const { name, isActive } = req.body;
    const data: any = {};
    if (name) data.name = name;
    if (isActive !== undefined) data.isActive = isActive;

    const section = await prisma.section.update({
      where: { id },
      data,
      include: { batch: true },
    });
    return res.json({ success: true, message: 'Section updated successfully', data: section });
  } catch (err) {
    next(err);
  }
}

// ----------------------------------------------------
// 6. CASCADING DROPDOWN OPTIONS & DEPARTMENTS
// ----------------------------------------------------
export async function listDepartments(req: Request, res: Response, next: NextFunction) {
  try {
    const progDepts = await prisma.programme.findMany({
      where: { isActive: true, department: { not: null } },
      select: { department: true },
      distinct: ['department'],
    });

    const userDepts = await prisma.user.findMany({
      where: { department: { not: null } },
      select: { department: true },
      distinct: ['department'],
    });

    const set = new Set<string>();
    progDepts.forEach((p) => {
      if (p.department?.trim()) set.add(p.department.trim());
    });
    userDepts.forEach((u) => {
      if (u.department?.trim()) set.add(u.department.trim());
    });

    if (set.size === 0) {
      set.add('School of Computing Sciences');
      set.add('School of Engineering');
      set.add('School of Management');
      set.add('Department of Science & Humanities');
    }

    const departments = Array.from(set).sort();
    return res.json({ success: true, data: departments });
  } catch (err) {
    next(err);
  }
}

export async function getCascadingOptions(req: Request, res: Response, next: NextFunction) {
  try {
    const { department, programmeId, batchId } = req.query;

    // 1. Distinct Departments
    const progDepts = await prisma.programme.findMany({
      where: { isActive: true, department: { not: null } },
      select: { department: true },
      distinct: ['department'],
    });
    const userDepts = await prisma.user.findMany({
      where: { department: { not: null } },
      select: { department: true },
      distinct: ['department'],
    });
    const deptSet = new Set<string>();
    progDepts.forEach((p) => p.department?.trim() && deptSet.add(p.department.trim()));
    userDepts.forEach((u) => u.department?.trim() && deptSet.add(u.department.trim()));
    if (deptSet.size === 0) {
      deptSet.add('School of Computing Sciences');
      deptSet.add('School of Engineering');
    }
    const departments = Array.from(deptSet).sort();

    // 2. Filter programmes by department if provided (with fuzzy matching and fallback)
    const progWhere: any = { isActive: true };
    const deptStr = department ? String(department).trim() : '';

    if (deptStr && deptStr !== 'ALL') {
      progWhere.department = deptStr;
    }

    let programmes = await prisma.programme.findMany({
      where: progWhere,
      include: {
        _count: { select: { batches: true, students: true } },
      },
      orderBy: { code: 'asc' },
    });

    // If exact department yielded 0 programmes, try keyword matching (e.g., 'Computer Science' matches 'School of Computing Sciences')
    if (programmes.length === 0 && deptStr && deptStr !== 'ALL') {
      const keywords = deptStr.toLowerCase().split(/[\s,&/]+/).filter((w) => w.length >= 3);
      const allActiveProgs = await prisma.programme.findMany({
        where: { isActive: true },
        include: {
          _count: { select: { batches: true, students: true } },
        },
        orderBy: { code: 'asc' },
      });

      // Filter by keywords against programme name, code, or department
      const keywordMatches = allActiveProgs.filter((p) => {
        const text = `${p.name} ${p.code} ${p.department || ''}`.toLowerCase();
        return keywords.some((k) => text.includes(k));
      });

      // Use matched programmes, or fallback to all active programmes so user is never blocked
      programmes = keywordMatches.length > 0 ? keywordMatches : allActiveProgs;
    }

    // 3. Batches
    let batches: any[] = [];
    if (programmeId) {
      batches = await masterRepository.getBatchesByProgramme(String(programmeId), true);
    }

    // 4. Sections
    let sections: any[] = [];
    if (batchId) {
      sections = await masterRepository.getSectionsByBatch(String(batchId), true);
    }

    return res.json({
      success: true,
      data: {
        departments,
        programmes,
        batches,
        sections,
      },
    });
  } catch (err) {
    next(err);
  }
}
