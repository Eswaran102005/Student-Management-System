import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 8: Boost Up Approval Workflow Integration Tests', () => {
  let adminToken: string;
  let principalToken: string;
  let staffToken: string;

  let testStudentId: string;
  let secondStudentId: string;
  let testProformaId: string;
  let testRequestId: string;

  beforeAll(async () => {
    // 1. Authenticate users
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@eduattend.edu',
      password: 'Password123!',
    });
    adminToken = adminLogin.body.data.accessToken;

    const principalLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'principal@eduattend.edu',
      password: 'Password123!',
    });
    principalToken = principalLogin.body.data.accessToken;

    const staffLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    staffToken = staffLogin.body.data.accessToken;

    // 2. Fetch test students from BCA Section A
    const students = await prisma.student.findMany({
      take: 2,
      orderBy: { registerNo: 'asc' },
    });
    testStudentId = students[0].id;
    secondStudentId = students[1].id;

    // 3. Fetch Proforma (Proforma B - Condonation)
    const proforma = await prisma.proforma.findFirst({
      where: { code: 'PROFORMA_B' },
    });
    testProformaId = proforma!.id;

    // Clean any pre-existing boost-up requests for these test students
    await prisma.boostUpRequest.deleteMany({
      where: { studentId: { in: [testStudentId, secondStudentId] } },
    });
  });

  afterAll(async () => {
    if (testStudentId && secondStudentId) {
      await prisma.boostUpRequest.deleteMany({
        where: { studentId: { in: [testStudentId, secondStudentId] } },
      });
    }
  });

  describe('1. Student Boost-Up Eligibility & Shortage Preview', () => {
    it('should calculate current percentage and shortage for all proformas', async () => {
      const res = await request(app)
        .get(`/api/v1/boost-up/preview/${testStudentId}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.student.id).toBe(testStudentId);
      expect(res.body.data.attendance).toBeDefined();
      expect(Array.isArray(res.body.data.proformaAnalysis)).toBe(true);
      expect(res.body.data.proformaAnalysis.length).toBeGreaterThan(0);
    });
  });

  describe('2. Staff Request Submission', () => {
    it('should submit a new Boost Up request as PENDING', async () => {
      const res = await request(app)
        .post('/api/v1/boost-up/request')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId: testStudentId,
          proformaId: testProformaId,
          percentage: 4.5,
          remarks: 'Student suffered severe dengue fever, submitted medical certificate verified by department.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PENDING');
      expect(res.body.data.percentage).toBe(4.5);
      expect(res.body.data.student.id).toBe(testStudentId);

      testRequestId = res.body.data.id;
    });

    it('should reject duplicate pending request for the same student', async () => {
      const res = await request(app)
        .post('/api/v1/boost-up/request')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId: testStudentId,
          proformaId: testProformaId,
          percentage: 3.0,
          remarks: 'Duplicate request test',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('pending Boost Up request already exists');
    });
  });

  describe('3. Inbox & Filtering', () => {
    it('should fetch list of boost up requests with summary counts', async () => {
      const res = await request(app)
        .get('/api/v1/boost-up/requests')
        .set('Authorization', `Bearer ${principalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.requests)).toBe(true);
      expect(res.body.data.summary).toBeDefined();
      expect(res.body.data.summary.total).toBeGreaterThan(0);
      expect(res.body.data.summary.pending).toBeGreaterThan(0);
    });

    it('should filter requests by status PENDING', async () => {
      const res = await request(app)
        .get('/api/v1/boost-up/requests')
        .set('Authorization', `Bearer ${principalToken}`)
        .query({ status: 'PENDING' });

      expect(res.status).toBe(200);
      const allPending = res.body.data.requests.every((r: any) => r.status === 'PENDING');
      expect(allPending).toBe(true);
    });
  });

  describe('4. Principal Approval Workflow', () => {
    it('should allow Principal to approve the pending request with remarks', async () => {
      const res = await request(app)
        .post(`/api/v1/boost-up/${testRequestId}/approve`)
        .set('Authorization', `Bearer ${principalToken}`)
        .send({
          remarks: 'Approved under special institutional condonation quota after doctor verification.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');
      expect(res.body.data.approvedById).toBeDefined();
      expect(res.body.data.approvedBy).toBeDefined();
    });

    it('should not allow re-approving an already approved request', async () => {
      const res = await request(app)
        .post(`/api/v1/boost-up/${testRequestId}/approve`)
        .set('Authorization', `Bearer ${principalToken}`)
        .send({ remarks: 'Re-approval attempt' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Cannot approve request with current status: APPROVED');
    });
  });

  describe('5. Principal Rejection Workflow', () => {
    let secondRequestId: string;

    beforeAll(async () => {
      const createRes = await request(app)
        .post('/api/v1/boost-up/request')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId: secondStudentId,
          proformaId: testProformaId,
          percentage: 8.0,
          remarks: 'Requesting condonation for excessive sports absence.',
        });
      secondRequestId = createRes.body.data.id;
    });

    it('should require rejection reason', async () => {
      const res = await request(app)
        .post(`/api/v1/boost-up/${secondRequestId}/reject`)
        .set('Authorization', `Bearer ${principalToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('rejection reason / remark is mandatory');
    });

    it('should reject pending request with valid remarks', async () => {
      const res = await request(app)
        .post(`/api/v1/boost-up/${secondRequestId}/reject`)
        .set('Authorization', `Bearer ${principalToken}`)
        .send({ remarks: 'Absence percentage exceeds maximum allowed boost-up limit.' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('REJECTED');
    });
  });
});
