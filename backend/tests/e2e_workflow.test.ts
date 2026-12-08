import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 9: Comprehensive End-to-End Workflow Integration Test', () => {
  let adminToken: string;
  let principalToken: string;
  let staffToken: string;

  let programmeId: string;
  let batchId: string;
  let sectionId: string;
  let registeredStudentId: string;
  let testRegNo: string;
  const testDate = '2026-10-15';

  beforeAll(async () => {
    // 1. Authenticate Admin
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@eduattend.edu',
      password: 'Password123!',
    });
    adminToken = adminRes.body.data.accessToken;

    // 2. Authenticate Principal
    const principalRes = await request(app).post('/api/v1/auth/login').send({
      email: 'principal@eduattend.edu',
      password: 'Password123!',
    });
    principalToken = principalRes.body.data.accessToken;

    // 3. Authenticate Staff
    const staffRes = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    staffToken = staffRes.body.data.accessToken;

    // 4. Fetch Master Cascade for BCA
    const prog = await prisma.programme.findFirst({ where: { code: 'BCA' } });
    const batch = await prisma.batch.findFirst({ where: { programmeId: prog!.id } });
    const section = await prisma.section.findFirst({ where: { batchId: batch!.id } });

    programmeId = prog!.id;
    batchId = batch!.id;
    sectionId = section!.id;
  });

  afterAll(async () => {
    // Cleanup any created student test record
    if (registeredStudentId) {
      await prisma.attendanceAudit.deleteMany({ where: { studentId: registeredStudentId } });
      await prisma.attendanceDetail.deleteMany({ where: { studentId: registeredStudentId } });
      await prisma.boostUpRequest.deleteMany({ where: { studentId: registeredStudentId } });
      await prisma.mLODEntry.deleteMany({ where: { studentId: registeredStudentId } });
      await prisma.longAbsent.deleteMany({ where: { studentId: registeredStudentId } });
      await prisma.student.deleteMany({ where: { id: registeredStudentId } });
    }
  });

  it('1. should verify Day Order lookup on an active working day', async () => {
    const res = await request(app)
      .get(`/api/v1/calendar/day-order?date=${testDate}`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isWorkingDay).toBe(true);
    expect(res.body.data.dayOrder).toBeDefined();
  });

  it('2. should preview sequential Reg No and register a new student', async () => {
    const previewRes = await request(app)
      .get(`/api/v1/students/next-reg-no?programmeId=${programmeId}&batchId=${batchId}&sectionId=${sectionId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(previewRes.status).toBe(200);
    expect(previewRes.body.success).toBe(true);
    testRegNo = previewRes.body.data.nextRegisterNo;
    expect(testRegNo).toBeDefined();

    const regRes = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        applicationId: `APP-E2E-${Date.now().toString().slice(-4)}`,
        fullName: 'E2E Test Student',
        gender: 'Female',
        contactNo: '+91 9888877777',
        parentEmail: 'parent.e2e@example.com',
        parentContactNo: '+91 9777766666',
        institutionName: 'Apex College of Higher Education',
        courseName: 'Bachelor of Computer Applications',
        schoolLastStudied: 'Apex High School',
        programmeId,
        batchId,
        sectionId,
        status: 'ACTIVE',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    registeredStudentId = regRes.body.data.id;
    expect(regRes.body.data.registerNo).toContain('BCA-2024-A-');
  });

  it('3. should mark hour 1 attendance with student Present and verify counts', async () => {
    const saveRes = await request(app)
      .post('/api/v1/attendance/save')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        programmeId,
        batchId,
        sectionId,
        date: testDate,
        hour: 1,
        attendance: [
          { studentId: registeredStudentId, status: 'PRESENT' }
        ],
      });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.success).toBe(true);
    expect(saveRes.body.data.presentCount).toBeGreaterThanOrEqual(1);
  });

  it('4. should modify student attendance from Present to Absent with audit trail', async () => {
    const modifyRes = await request(app)
      .post('/api/v1/attendance/save')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        programmeId,
        batchId,
        sectionId,
        date: testDate,
        hour: 1,
        reason: 'Student left early on medical grounds',
        attendance: [
          { studentId: registeredStudentId, status: 'ABSENT' }
        ],
      });

    expect(modifyRes.status).toBe(200);
    expect(modifyRes.body.success).toBe(true);
    expect(modifyRes.body.data.absentCount).toBeGreaterThanOrEqual(1);

    // Verify audit entry exists
    const audits = await prisma.attendanceAudit.findMany({
      where: { studentId: registeredStudentId },
    });
    expect(audits.length).toBeGreaterThanOrEqual(1);
    expect(audits[0].previousStatus).toBe('PRESENT');
    expect(audits[0].newStatus).toBe('ABSENT');
  });

  it('5. should enforce ML/OD session rules (0.5 day requires FN or AN session)', async () => {
    // Attempt invalid 0.5 day with FULL session -> should fail validation
    const invalidRes = await request(app)
      .post('/api/v1/leaves/mlod')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        studentId: registeredStudentId,
        type: 'OD',
        noOfDays: 0.5,
        fromDate: '2026-10-10',
        toDate: '2026-10-10',
        session: 'FULL',
        reason: 'Inter-collegiate symposium',
      });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);

    // Valid 0.5 day with FN session -> should succeed
    const validRes = await request(app)
      .post('/api/v1/leaves/mlod')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        studentId: registeredStudentId,
        type: 'OD',
        noOfDays: 0.5,
        fromDate: '2026-10-10',
        toDate: '2026-10-10',
        session: 'FN',
        reason: 'Inter-collegiate symposium presentation',
      });

    expect(validRes.status).toBe(201);
    expect(validRes.body.success).toBe(true);
  });

  it('6. should mark student Long Absent with remarks and verify status update', async () => {
    const longAbsentRes = await request(app)
      .post('/api/v1/leaves/long-absent')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        studentId: registeredStudentId,
        date: '2026-10-14',
        remark: 'Continuous medical hospital admission',
      });

    expect(longAbsentRes.status).toBe(201);
    expect(longAbsentRes.body.success).toBe(true);

    const studentProfile = await prisma.student.findUnique({
      where: { id: registeredStudentId },
    });
    expect(studentProfile?.status).toBe('LONG_ABSENT');
  });

  it('7. should generate Daily Attendance Report and include marked records', async () => {
    const dailyRes = await request(app)
      .get(`/api/v1/reports/daily?programmeId=${programmeId}&batchId=${batchId}&sectionId=${sectionId}&date=${testDate}`)
      .set('Authorization', `Bearer ${staffToken}`);

    expect(dailyRes.status).toBe(200);
    expect(dailyRes.body.success).toBe(true);
    expect(dailyRes.body.data.students).toBeDefined();
    expect(dailyRes.body.data.students.length).toBeGreaterThan(0);
  });

  it('8. should submit Boost Up request and Principal approves it', async () => {
    const proforma = await prisma.proforma.findFirst({
      where: { code: 'PROFORMA_B' },
    });

    const submitRes = await request(app)
      .post('/api/v1/boost-up/request')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        studentId: registeredStudentId,
        proformaId: proforma!.id,
        percentage: 5.0,
        remarks: 'Participated in State level sports event on medical OD',
      });

    expect(submitRes.status).toBe(201);
    expect(submitRes.body.success).toBe(true);
    const requestId = submitRes.body.data.id;

    // Principal approves the request
    const approveRes = await request(app)
      .post(`/api/v1/boost-up/${requestId}/approve`)
      .set('Authorization', `Bearer ${principalToken}`)
      .send({
        remarks: 'Approved by Principal under Special Sports Quota',
      });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.success).toBe(true);
    expect(approveRes.body.data.status).toBe('APPROVED');
    expect(approveRes.body.data.approvedBy).toBeDefined();
  }, 20000);
});
