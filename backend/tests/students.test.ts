import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 4: Student Registration Integration Tests', () => {
  let adminToken = '';
  let bcaProgId = '';
  let bcaBatchId = '';
  let bcaSectionId = '';
  let expectedRegNo = '';

  beforeAll(async () => {
    await prisma.$connect();
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@eduattend.edu', password: 'Password123!' });
    adminToken = loginRes.body.data.accessToken;

    const prog = await prisma.programme.findUnique({ where: { code: 'BCA' } });
    const batch = await prisma.batch.findFirst({ where: { programmeId: prog!.id } });
    const section = await prisma.section.findFirst({ where: { batchId: batch!.id } });

    bcaProgId = prog!.id;
    bcaBatchId = batch!.id;
    bcaSectionId = section!.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Student Listing', () => {
    it('should list all 30 seeded students', async () => {
      const res = await request(app)
        .get('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.students.length).toBeGreaterThanOrEqual(30);
    });

    it('should filter students by Programme and Section', async () => {
      const res = await request(app)
        .get(`/api/v1/students?programmeId=${bcaProgId}&sectionId=${bcaSectionId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.students.length).toBeGreaterThanOrEqual(15);
      expect(res.body.data.students[0].registerNo).toContain('BCA');
    });
  });

  describe('Sequential Register Number Generator', () => {
    it('should accurately preview the next sequential Register Number', async () => {
      const res = await request(app)
        .get(`/api/v1/students/next-reg-no?programmeId=${bcaProgId}&batchId=${bcaBatchId}&sectionId=${bcaSectionId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.nextRegisterNo).toMatch(/^BCA-2024-A-\d{4}$/);
      expectedRegNo = res.body.data.nextRegisterNo;
    });
  });

  describe('Student Registration', () => {
    it('should register a new student and auto-assign the sequential Register Number', async () => {
      const testAppId = `APP-TEST-${Date.now()}`;
      const res = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          applicationId: testAppId,
          fullName: 'Vikramaditya Chola',
          gender: 'Male',
          contactNo: '+91 9944556677',
          parentEmail: 'parent.vikram@example.com',
          parentContactNo: '+91 9944556600',
          institutionName: 'Apex College of Higher Education',
          courseName: 'Bachelor of Computer Applications',
          schoolLastStudied: 'National Higher Secondary School',
          programmeId: bcaProgId,
          batchId: bcaBatchId,
          sectionId: bcaSectionId,
          status: 'ACTIVE',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.registerNo).toBe(expectedRegNo);
      expect(res.body.data.fullName).toBe('Vikramaditya Chola');
    });

    it('should auto-assign the next sequential number for subsequent registration', async () => {
      const testAppId = `APP-TEST-2-${Date.now()}`;
      const res = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          applicationId: testAppId,
          fullName: 'Kalyani Sundari',
          gender: 'Female',
          contactNo: '+91 9944556688',
          institutionName: 'Apex College of Higher Education',
          courseName: 'Bachelor of Computer Applications',
          programmeId: bcaProgId,
          batchId: bcaBatchId,
          sectionId: bcaSectionId,
        });

      expect(res.status).toBe(201);
      const prefix = expectedRegNo.slice(0, expectedRegNo.lastIndexOf('-'));
      const num = parseInt(expectedRegNo.slice(expectedRegNo.lastIndexOf('-') + 1), 10);
      const nextExpected = `${prefix}-${String(num + 1).padStart(4, '0')}`;
      expect(res.body.data.registerNo).toBe(nextExpected);
    });

    it('should prevent duplicate Application ID', async () => {
      const dupRes = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          applicationId: 'APP-2024-0001', // Already exists in seed
          fullName: 'Duplicate Student',
          contactNo: '+91 9999999999',
          institutionName: 'Apex College',
          courseName: 'BCA',
          programmeId: bcaProgId,
          batchId: bcaBatchId,
          sectionId: bcaSectionId,
        });

      expect(dupRes.status).toBe(400);
      expect(dupRes.body.success).toBe(false);
    });

    it('should allow admin to provision student portal login credentials during direct registration', async () => {
      const ts = Date.now();
      const studentEmail = `direct.student.${ts}@example.com`;
      const regRes = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          applicationId: `APP-LOGIN-${ts}`,
          registerNo: `DIR-${ts}`,
          fullName: 'Direct Portal Student',
          contactNo: '+91 9876543219',
          parentEmail: studentEmail,
          password: 'Password123!',
          institutionName: 'Apex College',
          courseName: 'BCA',
          programmeId: bcaProgId,
          batchId: bcaBatchId,
          sectionId: bcaSectionId,
        });

      expect(regRes.status).toBe(201);
      expect(regRes.body.data.registerNo).toBe(`DIR-${ts}`);

      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: studentEmail,
          password: 'Password123!',
        });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.success).toBe(true);
      expect(loginRes.body.data.accessToken).toBeDefined();
      expect(loginRes.body.data.user.role).toBe('Student');
    });
  });

  describe('Student Status Update', () => {
    it('should update student status', async () => {
      const student = await prisma.student.findFirst({
        where: { registerNo: 'BCA-2024-A-0016' },
      });

      const res = await request(app)
        .put(`/api/v1/students/${student!.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'LONG_ABSENT' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('LONG_ABSENT');
    });
  });
});
