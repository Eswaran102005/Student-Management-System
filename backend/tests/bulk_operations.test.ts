import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 13: Bulk Operations & Student Import Wizard Integration Tests', () => {
  let adminToken: string;
  let bcaProgId: string;
  let bcaBatchId: string;
  let bcaSectionId: string;
  let importedStudentIds: string[] = [];

  beforeAll(async () => {
    // 1. Authenticate Admin
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@eduattend.edu',
      password: 'Password123!',
    });
    adminToken = adminRes.body.data.accessToken;

    // 2. Fetch BCA masters
    const prog = await prisma.programme.findFirst({ where: { code: 'BCA' } });
    const batch = await prisma.batch.findFirst({ where: { programmeId: prog!.id } });
    const section = await prisma.section.findFirst({ where: { batchId: batch!.id } });

    bcaProgId = prog!.id;
    bcaBatchId = batch!.id;
    bcaSectionId = section!.id;
  });

  afterAll(async () => {
    if (importedStudentIds.length > 0) {
      await prisma.attendanceDetail.deleteMany({ where: { studentId: { in: importedStudentIds } } });
      await prisma.student.deleteMany({ where: { id: { in: importedStudentIds } } });
    }
  });

  describe('1. Student Import Template & Preview Validation', () => {
    it('should download student CSV import template with expected headers', async () => {
      const res = await request(app)
        .get('/api/v1/bulk/students/template')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toContain('text/csv');
      expect(res.text).toContain('fullName,gender,contactNo,parentEmail');
    });

    it('should validate uploaded rows and report row-level errors', async () => {
      const testRows = [
        {
          fullName: 'Valid Student One',
          gender: 'Female',
          contactNo: '+91 9988776655',
          parentEmail: 'parent.valid1@example.com',
          parentContactNo: '+91 9988776600',
          applicationId: `APP-BULK-VALID-1-${Date.now()}`,
        },
        {
          // Invalid row: missing contactNo and bad email
          fullName: 'X', // too short
          gender: 'InvalidGender',
          contactNo: '',
          parentEmail: 'not-an-email',
          applicationId: `APP-BULK-INVALID-${Date.now()}`,
        },
      ];

      const res = await request(app)
        .post('/api/v1/bulk/students/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          rows: testRows,
          programmeId: bcaProgId,
          batchId: bcaBatchId,
          sectionId: bcaSectionId,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.validCount).toBe(1);
      expect(res.body.data.invalidCount).toBe(1);
      expect(res.body.data.invalidRows[0].rowNumber).toBe(2);
      expect(res.body.data.invalidRows[0].errors.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('2. Confirm Import & Auto-Sequential Reg No Assignment', () => {
    it('should import validated student rows and auto-generate unique sequential Register Numbers', async () => {
      const uniqueAppId1 = `APP-BULK-CONFIRM-1-${Date.now()}`;
      const uniqueAppId2 = `APP-BULK-CONFIRM-2-${Date.now()}`;

      const validRowsToImport = [
        {
          fullName: 'Ramesh Krishnan',
          gender: 'Male',
          contactNo: '+91 9123450001',
          parentEmail: 'parent.ramesh@example.com',
          parentContactNo: '+91 9123450002',
          applicationId: uniqueAppId1,
        },
        {
          fullName: 'Divya Bharathi',
          gender: 'Female',
          contactNo: '+91 9123450003',
          parentEmail: 'parent.divya@example.com',
          parentContactNo: '+91 9123450004',
          applicationId: uniqueAppId2,
        },
      ];

      const res = await request(app)
        .post('/api/v1/bulk/students/confirm')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRows: validRowsToImport,
          programmeId: bcaProgId,
          batchId: bcaBatchId,
          sectionId: bcaSectionId,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.importedCount).toBe(2);
      expect(res.body.data.students[0].registerNo).toContain('BCA');
      expect(res.body.data.students[1].registerNo).toContain('BCA');

      importedStudentIds = res.body.data.students.map((s: any) => s.id);
    });
  });

  describe('3. Bulk Promotion & Bulk Holiday Import', () => {
    it('should preview students for semester promotion', async () => {
      const res = await request(app)
        .get(`/api/v1/bulk/promote/preview?fromProgrammeId=${bcaProgId}&fromBatchId=${bcaBatchId}&fromSectionId=${bcaSectionId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.count).toBeGreaterThan(0);
    });

    it('should execute bulk promotion updating batch and section for selected students', async () => {
      if (importedStudentIds.length === 0) return;

      const res = await request(app)
        .post('/api/v1/bulk/promote/confirm')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          studentIds: [importedStudentIds[0]],
          targetBatchId: bcaBatchId,
          targetSectionId: bcaSectionId,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.count).toBe(1);
    });

    it('should bulk import institutional holidays', async () => {
      const holidays = [
        {
          name: 'Pongal Festival Day 1',
          date: '2027-01-14',
          description: 'Harvest festival holiday',
        },
        {
          name: 'Pongal Festival Day 2',
          date: '2027-01-15',
          description: 'Thiruvalluvar Day holiday',
        },
      ];

      const res = await request(app)
        .post('/api/v1/bulk/holidays')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ holidays });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });
  });
});
