import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';
import { hashPassword } from '../src/utils/password';
import { OtpService } from '../src/services/otp.service';

describe('Master Audit Regression & Security Verification Suite', () => {
  let adminToken = '';
  let adminUserId = '';
  let principalToken = '';
  let staffToken = '';
  let studentToken = '';
  let createdStudentUserId = '';
  let studentOneId = '';
  let studentTwoId = '';
  let programmeId = '';
  let batchId = '';
  let sectionId = '';
  let wrongBatchId = '';
  let tempMlodId = '';
  let tempBoostUpId = '';

  const testSuffix = Date.now();
  const studentEmail = `reg.student.${testSuffix}@eduattend.edu`;
  const otpTestEmail = `otp.reg.${testSuffix}@eduattend.edu`;

  beforeAll(async () => {
    await prisma.$connect();

    const [adminLogin, principalLogin, staffLogin] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'admin@eduattend.edu', password: 'Password123!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'principal@eduattend.edu', password: 'Password123!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff1@eduattend.edu', password: 'Password123!' }),
    ]);

    adminToken = adminLogin.body.data.accessToken;
    adminUserId = adminLogin.body.data.user.id;
    principalToken = principalLogin.body.data.accessToken;
    staffToken = staffLogin.body.data.accessToken;

    const students = await prisma.student.findMany({ take: 2, orderBy: { registerNo: 'asc' } });
    studentOneId = students[0].id;
    studentTwoId = students[1]?.id || students[0].id;
    programmeId = students[0].programmeId;
    batchId = students[0].batchId;
    sectionId = students[0].sectionId;

    const otherBatch = await prisma.batch.findFirst({ where: { id: { not: batchId } } });
    wrongBatchId = otherBatch?.id || '';

    const studentRole = await prisma.role.findFirst({ where: { name: 'Student' } });
    if (studentRole) {
      const pwHash = await hashPassword('Password123!');
      const stUser = await prisma.user.create({
        data: {
          email: studentEmail,
          passwordHash: pwHash,
          fullName: 'Regression Test Student',
          roleId: studentRole.id,
          status: 'ACTIVE',
        },
      });
      createdStudentUserId = stUser.id;
      // Ensure studentOne resolves to this test email temporarily only via separate student or lookup
      const loginRes = await request(app).post('/api/v1/auth/login').send({ email: studentEmail, password: 'Password123!' });
      studentToken = loginRes.body.data.accessToken;
    }
  });

  afterAll(async () => {
    if (tempMlodId) {
      await prisma.mLODEntry.deleteMany({ where: { id: tempMlodId } }).catch(() => {});
    }
    if (tempBoostUpId) {
      await prisma.boostUpRequest.deleteMany({ where: { id: tempBoostUpId } }).catch(() => {});
    }
    if (createdStudentUserId) {
      await prisma.userSession.deleteMany({ where: { userId: createdStudentUserId } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: createdStudentUserId } }).catch(() => {});
    }
    await prisma.emailVerificationOtp.deleteMany({ where: { email: otpTestEmail } }).catch(() => {});
    await prisma.$disconnect();
  });

  describe('1. System Health & Telemetry Security', () => {
    it('blocks unauthenticated and unauthorized roles from /health/system-health', async () => {
      const unauth = await request(app).get('/api/v1/health/system-health');
      expect(unauth.status).toBe(401);

      const staffRes = await request(app)
        .get('/api/v1/health/system-health')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(staffRes.status).toBe(403);

      const adminRes = await request(app)
        .get('/api/v1/health/system-health')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.system.uptimeSeconds).toBeGreaterThanOrEqual(0);
    });
  });

  describe('2. RBAC Privilege Escalation Guards', () => {
    it('prevents non-Super Admin from creating Admin accounts via /rbac/users or /admin/invitations', async () => {
      const adminRole = await prisma.role.findFirst({ where: { name: 'Admin' } });

      const rbacRes = await request(app)
        .post('/api/v1/rbac/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: 'Escalation Test',
          email: `esc.${testSuffix}@eduattend.edu`,
          password: 'Password123!',
          roleId: adminRole!.id,
        });
      expect(rbacRes.status).toBe(403);

      const inviteRes = await request(app)
        .post('/api/v1/admin/invitations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: `esc.inv.${testSuffix}@eduattend.edu`,
          roleName: 'Admin',
        });
      expect(inviteRes.status).toBe(403);
    });

    it('prevents self-modification in /admin/security/users/:userId/action', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/security/users/${adminUserId}/action`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'SUSPEND', reason: 'Self test' });
      expect(res.status).toBe(400);
    });
  });

  describe('3. Auth Session Rotation, Change Password & OTP Brute-Force Guard', () => {
    it('rotates refresh token and rejects reuse of old token', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'staff1@eduattend.edu', password: 'Password123!' });
      const r1 = loginRes.body.data.refreshToken;

      const rotRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: r1 });
      expect(rotRes.status).toBe(200);
      expect(rotRes.body.data.refreshToken).toBeDefined();
      expect(rotRes.body.data.refreshToken).not.toBe(r1);

      // Reusing old token r1 triggers reuse detection (403)
      const reuseRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: r1 });
      expect(reuseRes.status).toBe(403);
    });

    it('rejects changing password to the same current password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ oldPassword: 'Password123!', newPassword: 'Password123!' });
      expect(res.status).toBe(400);
    });

    it('invalidates OTP immediately on the 5th consecutive failed attempt', async () => {
      const { otpId } = await OtpService.generateOtp({
        email: otpTestEmail,
        purpose: 'STUDENT_REGISTRATION',
        ipAddress: '127.0.0.1',
      });
      await OtpService.markDispatched(otpId, 'STUDENT_REGISTRATION');

      for (let i = 1; i <= 4; i++) {
        await expect(
          OtpService.verifyOtp({ email: otpTestEmail, purpose: 'STUDENT_REGISTRATION', otp: '000000' })
        ).rejects.toThrow(`${5 - i} attempt(s) remaining`);
      }

      await expect(
        OtpService.verifyOtp({ email: otpTestEmail, purpose: 'STUDENT_REGISTRATION', otp: '000000' })
      ).rejects.toThrow('Maximum verification attempts exceeded');
    });
  });

  describe('4. Academic Hierarchy, Bulk Duplicate & Status Alias', () => {
    it('rejects mismatched Programme -> Batch -> Section hierarchy in student creation & bulk preview', async () => {
      if (!wrongBatchId) return;

      const stuRes = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          applicationId: `APP-HIER-${testSuffix}`,
          fullName: 'Hierarchy Test',
          contactNo: '9876543210',
          institutionName: 'Apex University',
          courseName: 'BCA',
          programmeId,
          batchId: wrongBatchId,
          sectionId,
        });
      expect(stuRes.status).toBe(400);

      const bulkRes = await request(app)
        .post('/api/v1/bulk/students/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          programmeId,
          batchId: wrongBatchId,
          sectionId,
          rows: [
            {
              fullName: 'Test Duplicate',
              gender: 'Male',
              contactNo: '9876543210',
              applicationId: `APP-DUP-${testSuffix}`,
            },
          ],
        });
      expect(bulkRes.status).toBe(400);
    });

    it('detects duplicate applicationId within the same CSV preview batch', async () => {
      const dupAppId = `APP-INTRA-${testSuffix}`;
      const res = await request(app)
        .post('/api/v1/bulk/students/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          programmeId,
          batchId,
          sectionId,
          rows: [
            { fullName: 'First Row', gender: 'Male', contactNo: '9876543210', applicationId: dupAppId },
            { fullName: 'Second Row', gender: 'Female', contactNo: '9876543211', applicationId: dupAppId },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.data.validCount).toBe(1);
      expect(res.body.data.invalidCount).toBe(1);
    });
  });

  describe('5. Boost-Up Approve RBAC, Leaves Overlap & Student IDOR Protection', () => {
    it('prevents Staff from approving Boost-Up requests (requires approve permission)', async () => {
      const pf = await prisma.proforma.findFirst({ where: { isActive: true } });
      if (!pf) return;

      const created = await prisma.boostUpRequest.create({
        data: {
          studentId: studentOneId,
          proformaId: pf.id,
          requestedById: adminUserId,
          percentage: 3.0,
          remarks: 'Regression RBAC test',
          status: 'PENDING',
        },
      });
      tempBoostUpId = created.id;

      const staffApprove = await request(app)
        .post(`/api/v1/boost-up/${created.id}/approve`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ remarks: 'Unauthorized attempt' });
      expect(staffApprove.status).toBe(403);

      const principalApprove = await request(app)
        .post(`/api/v1/boost-up/${created.id}/approve`)
        .set('Authorization', `Bearer ${principalToken}`)
        .send({ remarks: 'Verified by Principal' });
      expect(principalApprove.status).toBe(200);
    });

    it('prevents overlapping ML/OD entries and supports PUT/DELETE', async () => {
      const dateStr = '2026-10-15';
      const createRes = await request(app)
        .post('/api/v1/leaves/mlod')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId: studentOneId,
          type: 'OD',
          noOfDays: 1,
          fromDate: dateStr,
          toDate: dateStr,
          session: 'FULL',
          reason: 'Symposium test',
        });
      expect(createRes.status).toBe(201);
      tempMlodId = createRes.body.data.id;

      const overlapRes = await request(app)
        .post('/api/v1/leaves/mlod')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId: studentOneId,
          type: 'ML',
          noOfDays: 0.5,
          fromDate: dateStr,
          toDate: dateStr,
          session: 'FN',
          reason: 'Overlap check',
        });
      expect(overlapRes.status).toBe(409);

      const updateRes = await request(app)
        .put(`/api/v1/leaves/mlod/${tempMlodId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ reason: 'Updated Symposium Note' });
      expect(updateRes.status).toBe(200);

      const delRes = await request(app)
        .delete(`/api/v1/leaves/mlod/${tempMlodId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);
      tempMlodId = '';
    });

    it('blocks Student role from searching all students or accessing other students Portal/Profile360', async () => {
      if (!studentToken) return;

      const searchRes = await request(app)
        .get('/api/v1/leaves/search-student?query=a')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(searchRes.status).toBe(403);

      const portalRes = await request(app)
        .get(`/api/v1/workflows/portal/${studentTwoId}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(portalRes.status).toBe(403);

      const profRes = await request(app)
        .get(`/api/v1/analytics/student-360/${studentTwoId}`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(profRes.status).toBe(403);
    });
  });

  describe('6. Reports Contracts & Messaging Attachment Security', () => {
    it('returns aligned daily report structure and rejects incomplete export queries', async () => {
      const todayStr = new Date().toISOString().split('T')[0];
      const dailyRes = await request(app)
        .get('/api/v1/reports/daily')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({ programmeId, batchId, sectionId, date: todayStr });

      expect(dailyRes.status).toBe(200);
      if (dailyRes.body.data.students.length > 0) {
        const s = dailyRes.body.data.students[0];
        expect(s.hours).toBeDefined();
        expect(typeof s.dailyPercentage).toBe('number');
      }

      const badExport = await request(app)
        .get('/api/v1/reports/export/daily/excel')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(badExport.status).toBe(400);
    });

    it('blocks unsupported inline attachment MIME types in Messaging Hub', async () => {
      const res = await request(app)
        .post('/api/v1/messages/announcements')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          subject: 'Invalid Attachment Test',
          content: 'Testing MIME validation on inline attachment',
          targetScope: 'ALL',
          attachment: {
            fileName: 'payload.html',
            mimeType: 'text/html',
            base64: Buffer.from('<script>alert(1)</script>').toString('base64'),
          },
        });
      expect(res.status).toBe(400);
    });
  });

  describe('7. Secret Isolation, Prisma Readiness & Negative Security Tests', () => {
    it('verifies /health/readiness checks Prisma MongoDB connectivity', async () => {
      const res = await request(app).get('/health/readiness');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('READY');
      expect(res.body.checks.mongodb).toBe('CONNECTED');
    });

    it('isolates MFA encryption key from JWT secrets and rejects corrupted ciphertext', async () => {
      const { env } = await import('../src/config/environment');
      const { encryptSecret, decryptSecret } = await import('../src/utils/crypto');

      expect(env.mfaEncryptionKey).not.toBe(env.jwt.accessSecret);
      expect(env.mfaEncryptionKey).not.toBe(env.jwt.refreshSecret);

      const enc = encryptSecret('BASE32SECRETVALUE');
      expect(decryptSecret(enc)).toBe('BASE32SECRETVALUE');
      expect(decryptSecret('0000:1111:deadbeef')).toBe('');
    });

    it('blocks Student role from unauthorized invitations, substitute views, certificate IDOR, and leave apply IDOR', async () => {
      if (!studentToken) return;

      const invRes = await request(app)
        .post('/api/v1/admin/invitations')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ email: 'fake@eduattend.edu', roleName: 'Admin' });
      expect(invRes.status).toBe(403);

      const subRes = await request(app)
        .get('/api/v1/workflows/substitutes')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(subRes.status).toBe(403);

      const certRes = await request(app)
        .get(`/api/v1/analytics/student-360/${studentTwoId}/certificate`)
        .set('Authorization', `Bearer ${studentToken}`);
      expect(certRes.status).toBe(403);

      const leaveRes = await request(app)
        .post('/api/v1/workflows/leaves/apply')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          studentId: studentTwoId,
          type: 'OD',
          fromDate: '2026-10-15',
          toDate: '2026-10-15',
          session: 'FULL',
          noOfDays: 1,
          reason: 'IDOR attempt',
        });
      expect(leaveRes.status).toBe(403);
    });
  });
});
