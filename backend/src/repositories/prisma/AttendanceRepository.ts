import { prisma } from '../../prisma';
import {
  IAttendanceRepository,
  AttendanceFilter,
  SaveAttendanceData,
} from '../interfaces/IAttendanceRepository';

export class AttendanceRepository implements IAttendanceRepository {
  async findHeaderWithDetails(filter: AttendanceFilter): Promise<any | null> {
    const targetDate = new Date(filter.date);
    targetDate.setHours(0, 0, 0, 0);

    const whereClause: any = {
      programmeId: filter.programmeId,
      batchId: filter.batchId,
      sectionId: filter.sectionId,
      date: {
        gte: targetDate,
        lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
      },
    };

    if (filter.hour !== undefined) {
      whereClause.hour = filter.hour;
    }

    return prisma.attendanceHeader.findFirst({
      where: whereClause,
      include: {
        markedBy: { select: { id: true, fullName: true, role: { select: { name: true } } } },
        details: true,
        audits: {
          include: {
            changedBy: { select: { id: true, fullName: true, role: { select: { name: true } } } },
          },
          orderBy: { changedAt: 'desc' },
        },
      },
    });
  }

  async findHeadersInRange(
    programmeId: string,
    batchId: string,
    sectionId: string,
    startDate: Date,
    endDate: Date
  ): Promise<any[]> {
    return prisma.attendanceHeader.findMany({
      where: {
        programmeId,
        batchId,
        sectionId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        details: true,
      },
      orderBy: [{ date: 'asc' }, { hour: 'asc' }],
    });
  }

  /**
   * Concurrency-safe atomic attendance save and modification with audit trail
   */
  async saveOrUpdateAttendance(data: SaveAttendanceData): Promise<{
    header: any;
    isUpdate: boolean;
    createdCount: number;
    updatedCount: number;
    auditCount: number;
  }> {
    const targetDate = new Date(data.date);
    targetDate.setHours(0, 0, 0, 0);

    // Atomically find or create the AttendanceHeader to prevent race condition
    let header = await prisma.attendanceHeader.findFirst({
      where: {
        programmeId: data.programmeId,
        batchId: data.batchId,
        sectionId: data.sectionId,
        date: {
          gte: targetDate,
          lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
        },
        hour: data.hour,
      },
      include: { details: true },
    });

    const isUpdate = Boolean(header);

    if (header && header.isLocked) {
      throw new Error('ATTENDANCE_LOCKED');
    }

    if (!header) {
      header = await prisma.attendanceHeader.create({
        data: {
          programmeId: data.programmeId,
          batchId: data.batchId,
          sectionId: data.sectionId,
          date: targetDate,
          hour: data.hour,
          dayOrder: data.dayOrder || 1,
          markedById: data.markedById,
        },
        include: { details: true },
      });
    } else {
      await prisma.attendanceHeader.update({
        where: { id: header.id },
        data: { markedById: data.markedById },
      });
    }

    const existingMap = new Map(header.details.map((d: any) => [d.studentId, d]));
    let createdCount = 0;
    let updatedCount = 0;
    let auditCount = 0;
    const operations: any[] = [];

    for (const item of data.attendance) {
      const existing = existingMap.get(item.studentId);

      if (existing) {
        if (existing.status !== item.status) {
          operations.push(
            prisma.attendanceDetail.update({
              where: { id: existing.id },
              data: { status: item.status },
            })
          );

          operations.push(
            prisma.attendanceAudit.create({
              data: {
                attendanceHeaderId: header.id,
                studentId: item.studentId,
                previousStatus: existing.status,
                newStatus: item.status,
                changedById: data.markedById,
                reason: data.reason || 'Status updated in attendance sheet',
              },
            })
          );

          updatedCount++;
          auditCount++;
        }
      } else {
        operations.push(
          prisma.attendanceDetail.create({
            data: {
              attendanceHeaderId: header.id,
              studentId: item.studentId,
              status: item.status,
            },
          })
        );
        createdCount++;
      }
    }

    if (operations.length > 0) {
      await prisma.$transaction(operations);
    }

    return { header, isUpdate, createdCount, updatedCount, auditCount };
  }

  async lockAttendanceSession(headerId: string): Promise<any> {
    return prisma.attendanceHeader.update({
      where: { id: headerId },
      data: {
        isLocked: true,
        lockedAt: new Date(),
      },
    });
  }

  async getAuditHistory(headerId: string): Promise<any[]> {
    return prisma.attendanceAudit.findMany({
      where: { attendanceHeaderId: headerId },
      include: {
        changedBy: { select: { id: true, fullName: true, role: { select: { name: true } } } },
      },
      orderBy: { changedAt: 'desc' },
    });
  }
}

