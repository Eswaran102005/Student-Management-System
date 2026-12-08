import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 2: Master Screens Integration Tests', () => {
  let adminToken = '';
  let testAcademicYearId = '';
  let testProgrammeId = '';
  let testBatchId = '';

  beforeAll(async () => {
    await prisma.$connect();
    // Log in as Admin to obtain token
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@eduattend.edu', password: 'Password123!' });
    adminToken = res.body.data.accessToken;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Academic Year Master', () => {
    it('should list existing academic years', async () => {
      const res = await request(app)
        .get('/api/v1/masters/academic-years')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      testAcademicYearId = res.body.data[0].id;
    });

    it('should create a new academic year and prevent duplicates', async () => {
      const yearName = `2027-2028-TEST-${Date.now()}`;
      const createRes = await request(app)
        .post('/api/v1/masters/academic-years')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: yearName,
          startDate: '2027-06-01T00:00:00.000Z',
          endDate: '2028-05-31T23:59:59.000Z',
          isActive: true,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);

      // Duplicate should fail
      const dupRes = await request(app)
        .post('/api/v1/masters/academic-years')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: yearName,
          startDate: '2027-06-01T00:00:00.000Z',
          endDate: '2028-05-31T23:59:59.000Z',
        });
      expect(dupRes.status).toBe(400);
    });
  });

  describe('Programme Master', () => {
    it('should list programmes', async () => {
      const res = await request(app)
        .get('/api/v1/masters/programmes')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.some((p: any) => p.code === 'BCA')).toBe(true);
      testProgrammeId = res.body.data[0].id;
    });

    it('should create a new programme', async () => {
      const code = `ENG_${Date.now().toString().slice(-4)}`;
      const res = await request(app)
        .post('/api/v1/masters/programmes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code,
          name: 'Bachelor of Engineering in AI',
          department: 'School of Engineering',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.code).toBe(code);
    });
  });

  describe('Batch & Section Master', () => {
    it('should create batch linked to programme', async () => {
      const batchName = `2025-2029-${Date.now().toString().slice(-4)}`;
      const res = await request(app)
        .post('/api/v1/masters/batches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: batchName,
          programmeId: testProgrammeId,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe(batchName);
      testBatchId = res.body.data.id;
    });

    it('should create section linked to batch', async () => {
      const res = await request(app)
        .post('/api/v1/masters/sections')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Section B',
          batchId: testBatchId,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Section B');
    });
  });

  describe('Semester Master (Tied to Academic Year)', () => {
    it('should require valid academic year and reject duplicates for same semester number', async () => {
      // Clean any existing test semesters for this academic year
      await prisma.semester.deleteMany({ where: { academicYearId: testAcademicYearId } });

      // Create initial Semester 1
      const initialSem = await request(app)
        .post('/api/v1/masters/semesters')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          academicYearId: testAcademicYearId,
          semesterNumber: 1,
          name: 'Semester 1 Initial',
          startDate: '2024-07-01T00:00:00.000Z',
          endDate: '2024-12-15T23:59:59.000Z',
        });
      expect(initialSem.status).toBe(201);

      // Attempt creating duplicate Semester 1 under same academic year -> 400
      const dupRes = await request(app)
        .post('/api/v1/masters/semesters')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          academicYearId: testAcademicYearId,
          semesterNumber: 1,
          name: 'Semester 1 Duplicate',
          startDate: '2024-07-01T00:00:00.000Z',
          endDate: '2024-12-15T23:59:59.000Z',
        });

      expect(dupRes.status).toBe(400);

      // Creating Semester 2 should succeed
      const sem2Res = await request(app)
        .post('/api/v1/masters/semesters')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          academicYearId: testAcademicYearId,
          semesterNumber: 2,
          name: 'Semester 2 (Even 2024-2025)',
          startDate: '2025-01-05T00:00:00.000Z',
          endDate: '2025-05-20T23:59:59.000Z',
        });

      expect(sem2Res.status).toBe(201);
      expect(sem2Res.body.data.semesterNumber).toBe(2);
    });
  });

  describe('Cascading Dropdown Options (/api/v1/masters/cascade)', () => {
    it('should return programmes always, and batches/sections when parent is provided', async () => {
      // 1. Without params -> only programmes populated
      const res1 = await request(app)
        .get('/api/v1/masters/cascade')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res1.status).toBe(200);
      expect(res1.body.data.programmes.length).toBeGreaterThan(0);
      expect(res1.body.data.batches.length).toBe(0);
      expect(res1.body.data.sections.length).toBe(0);

      const progId = res1.body.data.programmes[0].id;

      // 2. With programmeId -> batches populated
      const res2 = await request(app)
        .get(`/api/v1/masters/cascade?programmeId=${progId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res2.status).toBe(200);
      expect(res2.body.data.batches.length).toBeGreaterThan(0);

      const batchId = res2.body.data.batches[0].id;

      // 3. With batchId -> sections populated
      const res3 = await request(app)
        .get(`/api/v1/masters/cascade?programmeId=${progId}&batchId=${batchId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res3.status).toBe(200);
      expect(res3.body.data.sections.length).toBeGreaterThan(0);
    });
  });
});
