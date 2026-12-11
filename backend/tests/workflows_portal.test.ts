import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 12: Workflows, Proxy Staff & Student Portal Integration Tests', () => {
  let adminToken: string;
  let principalToken: string;
  let staffToken: string;
  let staffUser: any;
  let substituteUser: any;
  let sampleStudent: any;
  let attendanceHeader: any;
  let correctionRequestId: string;
  let leaveRequestId: string;

  beforeAll(async () => {
    // 1. Authenticate users
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@eduattend.edu',
      password: 'Password123!',
    });
    adminToken = adminRes.body.data.accessToken;

    const principalRes = await request(app).post('/api/v1/auth/login').send({
      email: 'principal@eduattend.edu',
      password: 'Password123!',
    });
    principalToken = principalRes.body.data.accessToken;

    const staffRes = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    staffToken = staffRes.body.data.accessToken;
    staffUser = staffRes.body.data.user;

    // Fetch a second staff user as substitute
    substituteUser = await prisma.user.findFirst({
      where: { email: 'staff2@eduattend.edu' },
    });

    // Fetch sample student
    sampleStudent = await prisma.student.findFirst({
      where: { status: 'ACTIVE' },
      include: { programme: true, batch: true, section: true },
    });

    // Clean up any existing header for test date
    const testDate = new Date('2026-10-18');
    testDate.setHours(0, 0, 0, 0);

    const prevHeader = await prisma.attendanceHeader.findFirst({
      where: {
        programmeId: sampleStudent.programmeId,
        batchId: sampleStudent.batchId,
        sectionId: sampleStudent.sectionId,
        date: testDate,
        hour: 2,
      },
    });
    if (prevHeader) {
      await prisma.correctionRequest.deleteMany({ where: { attendanceHeaderId: prevHeader.id } });
      await prisma.attendanceAudit.deleteMany({ where: { attendanceHeaderId: prevHeader.id } });
      await prisma.attendanceDetail.deleteMany({ where: { attendanceHeaderId: prevHeader.id } });
      await prisma.attendanceHeader.delete({ where: { id: prevHeader.id } });
    }

    // Clean up any leftover substitute assignments for 2026-10-20
    const subDate = new Date('2026-10-20');
    subDate.setUTCHours(0, 0, 0, 0);
    await prisma.substituteAssignment.deleteMany({
      where: {
        date: {
          gte: subDate,
          lt: new Date(subDate.getTime() + 24 * 60 * 60 * 1000),
        },
        hour: 3,
      },
    });

    // Create a marked attendance header
    attendanceHeader = await prisma.attendanceHeader.create({
      data: {
        programmeId: sampleStudent.programmeId,
        batchId: sampleStudent.batchId,
        sectionId: sampleStudent.sectionId,
        date: testDate,
        hour: 2,
        dayOrder: 2,
        markedById: staffUser.id,
        isLocked: true, // locked header
        details: {
          create: [
            {
              studentId: sampleStudent.id,
              status: 'ABSENT',
            },
          ],
        },
      },
    });
  }, 30000);

  afterAll(async () => {
    const subDate = new Date('2026-10-20');
    subDate.setUTCHours(0, 0, 0, 0);
    await prisma.substituteAssignment.deleteMany({
      where: {
        date: {
          gte: subDate,
          lt: new Date(subDate.getTime() + 24 * 60 * 60 * 1000),
        },
        hour: 3,
      },
    });
    if (correctionRequestId) {
      await prisma.correctionRequest.deleteMany({ where: { id: correctionRequestId } });
    }
    if (leaveRequestId) {
      await prisma.leaveRequest.deleteMany({ where: { id: leaveRequestId } });
    }
  });

  describe('1. Attendance Edit Lock & Correction Approval Workflow', () => {
    it('should submit an attendance correction request for a locked hour', async () => {
      const res = await request(app)
        .post('/api/v1/workflows/corrections')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          attendanceHeaderId: attendanceHeader.id,
          reason: 'Student arrived late with permission slip verified by HOD',
          proposedChanges: [
            {
              studentId: sampleStudent.id,
              newStatus: 'PRESENT',
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PENDING');
      correctionRequestId = res.body.data.id;
    });

    it('should view correction requests inbox as Principal', async () => {
      const res = await request(app)
        .get('/api/v1/workflows/corrections?status=PENDING')
        .set('Authorization', `Bearer ${principalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should approve correction request and automatically update attendance detail with audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/workflows/corrections/${correctionRequestId}/review`)
        .set('Authorization', `Bearer ${principalToken}`)
        .send({
          action: 'APPROVE',
          remarks: 'Verified with departmental late slip.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');

      // Verify AttendanceDetail updated in DB
      const updatedDetail = await prisma.attendanceDetail.findUnique({
        where: {
          attendanceHeaderId_studentId: {
            attendanceHeaderId: attendanceHeader.id,
            studentId: sampleStudent.id,
          },
        },
      });
      expect(updatedDetail?.status).toBe('PRESENT');

      // Verify AttendanceAudit recorded
      const audits = await prisma.attendanceAudit.findMany({
        where: { attendanceHeaderId: attendanceHeader.id },
      });
      expect(audits.length).toBeGreaterThanOrEqual(1);
      expect(audits[0].newStatus).toBe('PRESENT');
    });
  });

  describe('2. Substitute / Proxy Staff Handling', () => {
    let subAssignmentId: string;

    it('should assign a substitute faculty for a specific date and hour slot', async () => {
      const res = await request(app)
        .post('/api/v1/workflows/substitutes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          date: '2026-10-20',
          hour: 3,
          originalStaffId: staffUser.id,
          substituteStaffId: substituteUser.id,
          reason: 'Faculty on external examination duty',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.substituteStaff.fullName).toBe(substituteUser.fullName);
      subAssignmentId = res.body.data.id;
    });

    it('should detect and reject substitute assignment conflict in same hour slot', async () => {
      // Try assigning the same substitute to another faculty in the same date & hour
      const adminUser = await prisma.user.findFirst({ where: { role: { name: 'Admin' } } });
      const conflictRes = await request(app)
        .post('/api/v1/workflows/substitutes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          date: '2026-10-20',
          hour: 3,
          originalStaffId: adminUser!.id,
          substituteStaffId: substituteUser.id, // Conflict!
          reason: 'Another substitute request',
        });

      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.success).toBe(false);
      expect(conflictRes.body.message).toContain('Conflict detected');
    });

    it('should list substitute assignments and delete', async () => {
      const listRes = await request(app)
        .get('/api/v1/workflows/substitutes?date=2026-10-20')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
      expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

      const delRes = await request(app)
        .delete(`/api/v1/workflows/substitutes/${subAssignmentId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });
  });

  describe('3. Student Portal & Online Leave Requests', () => {
    it('should submit an online leave request with supporting document URL', async () => {
      const res = await request(app)
        .post('/api/v1/workflows/leaves/apply')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId: sampleStudent.id,
          type: 'ML',
          fromDate: '2026-10-22',
          toDate: '2026-10-24',
          session: 'FULL',
          noOfDays: 3.0,
          reason: 'Severe food poisoning hospital treatment',
          documentUrl: 'https://storage.example.com/medical_certs/cert_123.pdf',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PENDING');
      leaveRequestId = res.body.data.id;
    });

    it('should list submitted leave requests for faculty review', async () => {
      const res = await request(app)
        .get('/api/v1/workflows/leaves/inbox?status=PENDING')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      const item = res.body.data.find((l: any) => l.id === leaveRequestId);
      expect(item).toBeDefined();
      expect(item.documentUrl).toContain('cert_123.pdf');
    });

    it('should approve leave request and automatically create official MLODEntry', async () => {
      const res = await request(app)
        .patch(`/api/v1/workflows/leaves/${leaveRequestId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          action: 'APPROVE',
          remarks: 'Medical certificate verified by college physician.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');

      // Verify MLODEntry was automatically created in the database
      const mlodRecord = await prisma.mLODEntry.findFirst({
        where: {
          studentId: sampleStudent.id,
          type: 'ML',
          noOfDays: 3.0,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
      expect(mlodRecord).toBeDefined();
      expect(mlodRecord?.reason).toContain('Approved Online Leave');
    });

    it('should fetch read-only Student Portal summary metrics and status', async () => {
      const res = await request(app)
        .get(`/api/v1/workflows/portal/${sampleStudent.id}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.student.id).toBe(sampleStudent.id);
      expect(res.body.data.metrics).toHaveProperty('percentage');
      expect(res.body.data.leaveRequests.length).toBeGreaterThanOrEqual(1);
    });
  });
});
