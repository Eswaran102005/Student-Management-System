import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 7: Reports Engine Integration Tests', () => {
  let staffToken = '';
  let programmeId = '';
  let batchId = '';
  let sectionId = '';
  let studentId = '';
  let studentRegNo = '';
  const testDate = '2026-10-14';

  beforeAll(async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    staffToken = loginRes.body.data.accessToken;

    const prog = await prisma.programme.findFirst({ where: { code: 'BCA' } });
    const batch = await prisma.batch.findFirst({ where: { programmeId: prog!.id } });
    const section = await prisma.section.findFirst({ where: { batchId: batch!.id } });
    const student = await prisma.student.findFirst({
      where: { programmeId: prog!.id, sectionId: section!.id },
    });

    programmeId = prog!.id;
    batchId = batch!.id;
    sectionId = section!.id;
    studentId = student!.id;
    studentRegNo = student!.registerNo;
  });

  describe('Daily Wise Attendance Report', () => {
    it('should generate daily report with student hour columns and attendance %', async () => {
      const res = await request(app)
        .get('/api/v1/reports/daily')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('students');
      expect(res.body.data.students.length).toBeGreaterThan(0);
      expect(res.body.data.students[0]).toHaveProperty('hour1');
      expect(res.body.data.students[0]).toHaveProperty('percentage');
    });

    it('should filter daily report by student Register Number search', async () => {
      const res = await request(app)
        .get('/api/v1/reports/daily')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
          search: studentRegNo,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.students.length).toBe(1);
      expect(res.body.data.students[0].registerNo).toBe(studentRegNo);
    });
  });

  describe('Monthly Attendance Report', () => {
    it('should generate monthly report and flag warning for future months', async () => {
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 2);
      const futureMonth = `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(2, '0')}`;

      const res = await request(app)
        .get('/api/v1/reports/monthly')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          month: futureMonth,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.warningMessage).toContain('Future month selected');
    });

    it('should generate monthly report for valid month with student attendance %', async () => {
      const res = await request(app)
        .get('/api/v1/reports/monthly')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          month: '2026-10',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.students.length).toBeGreaterThan(0);
      expect(res.body.data.students[0]).toHaveProperty('percentage');
    });
  });

  describe('Semester Attendance Report', () => {
    it('should generate semester attendance summary with Proforma eligibility', async () => {
      const res = await request(app)
        .get('/api/v1/reports/semester')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.students.length).toBeGreaterThan(0);
      expect(res.body.data.students[0]).toHaveProperty('proformaCategory');
      expect(res.body.data.students[0]).toHaveProperty('isEligible');
    });
  });

  describe('Attendance Boost Up Report', () => {
    it('should return Boost Up report listing students and proformas', async () => {
      const res = await request(app)
        .get('/api/v1/reports/boost-up')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('requests');
      expect(res.body.data).toHaveProperty('proformas');
      expect(res.body.data.proformas.length).toBeGreaterThan(0);
    });

    it('should warn when future month is selected in Boost Up report', async () => {
      const res = await request(app)
        .get('/api/v1/reports/boost-up')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          month: '2029-12',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.warningMessage).toContain('Future month selected');
    });
  });

  describe('Binary Report Export Engine (PDF & Excel)', () => {
    it('should export daily report as Excel spreadsheet', async () => {
      const res = await request(app)
        .get('/api/v1/reports/export/daily/excel')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
        });

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toContain('vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      expect(res.header['content-disposition']).toContain('attachment');
      const hasContent = Buffer.isBuffer(res.body) ? res.body.length > 0 : !!res.text || !!res.body;
      expect(hasContent).toBe(true);
    });

    it('should export daily report as PDF document', async () => {
      const res = await request(app)
        .get('/api/v1/reports/export/daily/pdf')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
        });

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toContain('application/pdf');
      expect(res.header['content-disposition']).toContain('attachment');
    });

    it('should export monthly, semester, and boost-up reports as Excel', async () => {
      const monthlyRes = await request(app)
        .get('/api/v1/reports/export/monthly/excel')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({ programmeId, batchId, sectionId, month: '2026-10' });
      expect(monthlyRes.status).toBe(200);

      const semRes = await request(app)
        .get('/api/v1/reports/export/semester/excel')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({ programmeId, batchId, sectionId });
      expect(semRes.status).toBe(200);

      const boostRes = await request(app)
        .get('/api/v1/reports/export/boost_up/excel')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({ programmeId, batchId, sectionId });
      expect(boostRes.status).toBe(200);
    });
  });
});
