import { prisma } from '../../prisma';
import { IStudentRepository, StudentQueryFilter } from '../interfaces/IStudentRepository';

export class StudentRepository implements IStudentRepository {
  async findById(id: string): Promise<any | null> {
    return prisma.student.findUnique({
      where: { id },
      include: {
        programme: true,
        batch: true,
        section: true,
      },
    });
  }

  async findByRegisterNo(registerNo: string): Promise<any | null> {
    return prisma.student.findUnique({
      where: { registerNo },
      include: {
        programme: true,
        batch: true,
        section: true,
      },
    });
  }

  async findStudents(filter: StudentQueryFilter): Promise<{ students: any[]; total: number }> {
    const page = filter.page || 1;
    const limit = filter.limit || 50;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (filter.programmeId) where.programmeId = filter.programmeId;
    if (filter.batchId) where.batchId = filter.batchId;
    if (filter.sectionId) where.sectionId = filter.sectionId;
    if (filter.status) where.status = filter.status;

    if (filter.search) {
      where.OR = [
        { fullName: { contains: filter.search, mode: 'insensitive' } },
        { registerNo: { contains: filter.search, mode: 'insensitive' } },
        { applicationId: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    const [students, total] = await Promise.all([
      prisma.student.findMany({
        where,
        skip,
        take: limit,
        orderBy: { registerNo: 'asc' },
        include: {
          programme: { select: { id: true, name: true, code: true } },
          batch: { select: { id: true, name: true } },
          section: { select: { id: true, name: true } },
        },
      }),
      prisma.student.count({ where }),
    ]);

    return { students, total };
  }

  async countActiveStudents(programmeId: string, batchId: string, sectionId: string): Promise<number> {
    return prisma.student.count({
      where: {
        programmeId,
        batchId,
        sectionId,
        status: 'ACTIVE',
      },
    });
  }

  async createStudent(data: any): Promise<any> {
    return prisma.student.create({ data });
  }

  async updateStudent(id: string, data: any): Promise<any> {
    return prisma.student.update({
      where: { id },
      data,
    });
  }

  async getStudent360(id: string): Promise<any | null> {
    return prisma.student.findUnique({
      where: { id },
      include: {
        programme: true,
        batch: true,
        section: true,
        leaveRequests: { orderBy: { createdAt: 'desc' }, take: 10 },
        mlodEntries: { orderBy: { createdAt: 'desc' }, take: 10 },
        longAbsents: { orderBy: { date: 'desc' }, take: 5 },
        boostUpRequests: {
          include: { proforma: true, approvedBy: { select: { fullName: true } } },
          orderBy: { createdAt: 'desc' },
        },
        studentNotes: { orderBy: { createdAt: 'desc' } },
      },
    });
  }
}

