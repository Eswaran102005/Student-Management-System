import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 5: Attendance Marking & Audit Trail Integration Tests', () => {
  let staffToken: string;
  let programmeId: string;
  let batchId: string;
  let sectionId: string;
  let student1Id: string;
  let student2Id: string;
  const testDate = '2026-10-14'; // Valid current date

  beforeAll(async () => {
    // 1. Login as Staff
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    staffToken = loginRes.body.data.accessToken;

    // 2. Query Placement (BCA, Batch 2024-2027, Section A)
    const prog = await prisma.programme.findFirst({ where: { code: 'BCA' } });
    const batch = await prisma.batch.findFirst({ where: { programmeId: prog!.id } });
    const section = await prisma.section.findFirst({ where: { batchId: batch!.id } });

    programmeId = prog!.id;
    batchId = batch!.id;
    sectionId = section!.id;

    // Fetch two students in this section
    const students = await prisma.student.findMany({
      where: { programmeId, batchId, sectionId },
      take: 2,
    });
    student1Id = students[0].id;
    student2Id = students[1].id;

    // Clean any prior headers for this section on testDate
    const targetDate = new Date(testDate);
    targetDate.setHours(0, 0, 0, 0);
    const existingHeader = await prisma.attendanceHeader.findFirst({
      where: {
        programmeId,
        batchId,
        sectionId,
        date: {
          gte: targetDate,
          lt: new Date(targetDate.getTime() + 24 * 60 * 60 * 1000),
        },
        hour: 1,
      },
    });
    if (existingHeader) {
      await prisma.attendanceAudit.deleteMany({ where: { attendanceHeaderId: existingHeader.id } });
      await prisma.attendanceDetail.deleteMany({ where: { attendanceHeaderId: existingHeader.id } });
      await prisma.attendanceHeader.delete({ where: { id: existingHeader.id } });
    }
  });

  describe('Business Rule Validations', () => {
    it('should reject attendance marking for future dates', async () => {
      const res = await request(app)
        .get('/api/v1/attendance/hours-status')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: '2026-12-31', // Future date
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.isFutureDate).toBe(true);
      expect(res.body.message).toContain('Future dates are not selectable');
    });

    it('should block attendance marking and return Non-Working Day for mapped holiday', async () => {
      const holidayDate = new Date('2026-10-13');
      holidayDate.setHours(0, 0, 0, 0);
      const holidayDateStr = '2026-10-13';

      // Upsert a test holiday on this date
      await prisma.holiday.upsert({
        where: { date: holidayDate },
        update: { name: 'Institutional Festival Holiday' },
        create: { name: 'Institutional Festival Holiday', date: holidayDate },
      });

      const res = await request(app)
        .get('/api/v1/attendance/hours-status')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: holidayDateStr,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isNonWorkingDay).toBe(true);
      expect(res.body.data.nonWorkingReason).toContain('Institutional Festival Holiday');
    });
  });

  describe('Hours Status & Session Sheet', () => {
    it('should return Hour Cards (Hour 1..6) and Day Order for a working date', async () => {
      const res = await request(app)
        .get('/api/v1/attendance/hours-status')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isNonWorkingDay).toBe(false);
      expect(res.body.data.dayOrder).toBeGreaterThanOrEqual(1);
      expect(res.body.data.hours.length).toBeGreaterThanOrEqual(6);
      expect(res.body.data.hours[0].hourNumber).toBe(1);
    });

    it('should fetch students for attendance marking session', async () => {
      const res = await request(app)
        .get('/api/v1/attendance/session-students')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
          hour: 1,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.students.length).toBeGreaterThan(0);
      expect(res.body.data.students[0]).toHaveProperty('registerNo');
      expect(res.body.data.students[0]).toHaveProperty('status');
    });
  });

  describe('Save Attendance & Audit Trail Modification', () => {
    it('should save initial attendance for Hour 1', async () => {
      const res = await request(app)
        .post('/api/v1/attendance/save')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
          hour: 1,
          attendance: [
            { studentId: student1Id, status: 'PRESENT' },
            { studentId: student2Id, status: 'ABSENT' },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.presentCount).toBe(1);
      expect(res.body.data.absentCount).toBe(1);
    });

    it('should modify attendance (P to A) and record an audit log in AttendanceAudit', async () => {
      // Modify student1 from PRESENT -> ABSENT
      const modifyRes = await request(app)
        .post('/api/v1/attendance/save')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
          hour: 1,
          reason: 'Student left campus with gate pass',
          attendance: [
            { studentId: student1Id, status: 'ABSENT' }, // Modified
            { studentId: student2Id, status: 'ABSENT' },
          ],
        });

      expect(modifyRes.status).toBe(200);
      expect(modifyRes.body.success).toBe(true);
      expect(modifyRes.body.data.auditLogsCreated).toBe(1);

      // Verify audit log exists in DB
      const headerId = modifyRes.body.data.headerId;
      const audits = await prisma.attendanceAudit.findMany({
        where: { attendanceHeaderId: headerId, studentId: student1Id },
      });

      expect(audits.length).toBeGreaterThan(0);
      expect(audits[0].previousStatus).toBe('PRESENT');
      expect(audits[0].newStatus).toBe('ABSENT');
      expect(audits[0].reason).toBe('Student left campus with gate pass');
    });

    it('should reflect updated attendance counts on Hour Cards', async () => {
      const res = await request(app)
        .get('/api/v1/attendance/hours-status')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({
          programmeId,
          batchId,
          sectionId,
          date: testDate,
        });

      expect(res.status).toBe(200);
      const hour1 = res.body.data.hours.find((h: any) => h.hourNumber === 1);
      expect(hour1.isMarked).toBe(true);
      expect(hour1.absentCount).toBe(2);
      expect(hour1.presentCount).toBe(0);
    });
  });
});
