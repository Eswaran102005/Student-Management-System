import { prisma } from '../../prisma';
import { IMasterRepository } from '../interfaces/IMasterRepository';
import { getCache, setCache, invalidateCache } from '../../config/redis';

export class MasterRepository implements IMasterRepository {
  private TTL = 600; // 10 minutes cache for cascading master dropdowns

  async getProgrammes(activeOnly: boolean = true): Promise<any[]> {
    const cacheKey = `masters:programmes:${activeOnly}`;
    const cached = await getCache<any[]>(cacheKey);
    if (cached) return cached;

    const data = await prisma.programme.findMany({
      where: activeOnly ? { isActive: true } : {},
      orderBy: { name: 'asc' },
    });

    await setCache(cacheKey, data, this.TTL);
    return data;
  }

  async getBatchesByProgramme(programmeId: string, activeOnly: boolean = true): Promise<any[]> {
    const cacheKey = `masters:batches:${programmeId}:${activeOnly}`;
    const cached = await getCache<any[]>(cacheKey);
    if (cached) return cached;

    const data = await prisma.batch.findMany({
      where: {
        programmeId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: {
        _count: {
          select: { students: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    await setCache(cacheKey, data, this.TTL);
    return data;
  }

  async getSectionsByBatch(batchId: string, activeOnly: boolean = true): Promise<any[]> {
    const cacheKey = `masters:sections:${batchId}:${activeOnly}`;
    const cached = await getCache<any[]>(cacheKey);
    if (cached) return cached;

    const data = await prisma.section.findMany({
      where: {
        batchId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: {
        _count: {
          select: { students: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    await setCache(cacheKey, data, this.TTL);
    return data;
  }

  async getAcademicYears(): Promise<any[]> {
    const cacheKey = 'masters:academic_years';
    const cached = await getCache<any[]>(cacheKey);
    if (cached) return cached;

    const data = await prisma.academicYear.findMany({
      orderBy: { startDate: 'desc' },
      include: { semesters: true },
    });

    await setCache(cacheKey, data, this.TTL);
    return data;
  }

  async getActiveSemester(): Promise<any | null> {
    const cacheKey = 'masters:active_semester';
    const cached = await getCache<any>(cacheKey);
    if (cached) return cached;

    const data = await prisma.semester.findFirst({
      where: { isActive: true },
      include: { academicYear: true },
      orderBy: { startDate: 'desc' },
    });

    if (data) {
      await setCache(cacheKey, data, this.TTL);
    }
    return data;
  }

  async getProformas(): Promise<any[]> {
    const cacheKey = 'masters:proformas';
    const cached = await getCache<any[]>(cacheKey);
    if (cached) return cached;

    const data = await prisma.proforma.findMany({
      where: { isActive: true },
      orderBy: { minPercent: 'asc' },
    });

    await setCache(cacheKey, data, this.TTL);
    return data;
  }

  async invalidateProgrammeCache() {
    await Promise.all([
      invalidateCache('masters:programmes:true'),
      invalidateCache('masters:programmes:false'),
    ]);
  }

  async invalidateBatchCache(programmeId: string) {
    await Promise.all([
      invalidateCache(`masters:batches:${programmeId}:true`),
      invalidateCache(`masters:batches:${programmeId}:false`),
    ]);
  }

  async invalidateSectionCache(batchId: string) {
    await Promise.all([
      invalidateCache(`masters:sections:${batchId}:true`),
      invalidateCache(`masters:sections:${batchId}:false`),
    ]);
  }

  async invalidateSemesterCache() {
    await Promise.all([
      invalidateCache('masters:academic_years'),
      invalidateCache('masters:active_semester'),
    ]);
  }
}

