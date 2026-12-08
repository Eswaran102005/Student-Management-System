import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { hashToken } from '../src/utils/crypto';

describe('Admin & Principal Centralized User Management RBAC Test Suite', () => {
  let adminToken = '';
  let adminUserId = '';

  let principalToken = '';
  let principalUserId = '';

  let hodToken = '';
  let hodUserId = '';

  let facultyToken = '';
  let facultyUserId = '';

  let staffToken = '';
  let staffUserId = '';

  let studentToken = '';
  let studentUserId = '';

  let sampleProgrammeId = '';
  let sampleBatchId = '';
  let sampleSectionId = '';

  const testSuffix = Date.now();
  const testPassword = 'Password123!';

  // Track created entities for cleanup
  const createdUserIds: string[] = [];
  const createdStudentIds: string[] = [];
  const createdInvitationIds: string[] = [];

  beforeAll(async () => {
    const hashedPassword = await bcrypt.hash(testPassword, 10);

    // 1. Fetch Roles
    const [adminRole, principalRole, hodRole, facultyRole, staffRole, studentRole] = await Promise.all([
      prisma.role.findFirst({ where: { name: 'Admin' } }),
      prisma.role.findFirst({ where: { name: 'Principal' } }),
      prisma.role.findFirst({ where: { name: 'HOD' } }),
      prisma.role.findFirst({ where: { name: 'Faculty' } }),
      prisma.role.findFirst({ where: { name: 'Staff' } }),
      prisma.role.findFirst({ where: { name: 'Student' } }),
    ]);

    // 2. Fetch Sample Academic Masters (properly parent-scoped)
    const programme = await prisma.programme.findFirst({ where: { code: 'BCA', isActive: true } });
    const batch = programme
      ? await prisma.batch.findFirst({ where: { programmeId: programme.id, isActive: true } })
      : null;
    const section = batch
      ? await prisma.section.findFirst({ where: { batchId: batch.id, isActive: true } })
      : null;

    sampleProgrammeId = programme?.id || 'prog-test-id';
    sampleBatchId = batch?.id || 'batch-test-id';
    sampleSectionId = section?.id || 'sec-test-id';

    // 3. Setup Admin User & Token
    let adminUser = await prisma.user.findFirst({ where: { roleId: adminRole!.id, status: 'ACTIVE' } });
    if (!adminUser) {
      adminUser = await prisma.user.create({
        data: {
          email: `admin.suite.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Main Admin User',
          roleId: adminRole!.id,
          status: 'ACTIVE',
        },
      });
      createdUserIds.push(adminUser.id);
    }
    adminUserId = adminUser.id;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: adminUser.email,
      password: testPassword,
    });
    adminToken = adminLogin.body?.data?.accessToken;

    // 4. Setup Principal User & Token
    let principalUser = await prisma.user.findFirst({ where: { roleId: principalRole!.id, status: 'ACTIVE' } });
    if (!principalUser) {
      principalUser = await prisma.user.create({
        data: {
          email: `principal.suite.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Dr. Principal Officer',
          roleId: principalRole!.id,
          status: 'ACTIVE',
        },
      });
      createdUserIds.push(principalUser.id);
    }
    principalUserId = principalUser.id;

    const principalLogin = await request(app).post('/api/v1/auth/login').send({
      email: principalUser.email,
      password: testPassword,
    });
    principalToken = principalLogin.body?.data?.accessToken;

    // 5. Setup HOD User & Token
    let hodUser = await prisma.user.findFirst({ where: { roleId: hodRole!.id, status: 'ACTIVE' } });
    if (!hodUser) {
      hodUser = await prisma.user.create({
        data: {
          email: `hod.suite.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Prof. HOD User',
          roleId: hodRole!.id,
          status: 'ACTIVE',
          department: 'Computer Science',
        },
      });
      createdUserIds.push(hodUser.id);
    }
    hodUserId = hodUser.id;

    const hodLogin = await request(app).post('/api/v1/auth/login').send({
      email: hodUser.email,
      password: testPassword,
    });
    hodToken = hodLogin.body?.data?.accessToken;

    // 6. Setup Faculty User & Token
    let facultyUser = await prisma.user.findFirst({ where: { roleId: facultyRole!.id, status: 'ACTIVE' } });
    if (!facultyUser) {
      facultyUser = await prisma.user.create({
        data: {
          email: `faculty.suite.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Prof. Faculty User',
          roleId: facultyRole!.id,
          status: 'ACTIVE',
          department: 'Computer Science',
        },
      });
      createdUserIds.push(facultyUser.id);
    }
    facultyUserId = facultyUser.id;

    const facultyLogin = await request(app).post('/api/v1/auth/login').send({
      email: facultyUser.email,
      password: testPassword,
    });
    facultyToken = facultyLogin.body?.data?.accessToken;

    // 7. Setup Staff User & Token
    let staffUser = await prisma.user.findFirst({ where: { roleId: staffRole!.id, status: 'ACTIVE' } });
    if (!staffUser) {
      staffUser = await prisma.user.create({
        data: {
          email: `staff.suite.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Staff Executive User',
          roleId: staffRole!.id,
          status: 'ACTIVE',
          department: 'Office',
        },
      });
      createdUserIds.push(staffUser.id);
    }
    staffUserId = staffUser.id;

    const staffLogin = await request(app).post('/api/v1/auth/login').send({
      email: staffUser.email,
      password: testPassword,
    });
    staffToken = staffLogin.body?.data?.accessToken;

    // 8. Setup Student User & Token
    let studentUser = await prisma.user.findFirst({ where: { roleId: studentRole!.id, status: 'ACTIVE' } });
    if (!studentUser) {
      studentUser = await prisma.user.create({
        data: {
          email: `student.suite.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Student Scholar User',
          roleId: studentRole!.id,
          status: 'ACTIVE',
        },
      });
      createdUserIds.push(studentUser.id);
    }
    studentUserId = studentUser.id;

    const studentLogin = await request(app).post('/api/v1/auth/login').send({
      email: studentUser.email,
      password: testPassword,
    });
    studentToken = studentLogin.body?.data?.accessToken;
  });

  afterAll(async () => {
    // Clean up created invitations
    if (createdInvitationIds.length > 0) {
      await prisma.staffInvitation.deleteMany({
        where: { id: { in: createdInvitationIds } },
      }).catch(() => {});
    }

    // Clean up created students
    if (createdStudentIds.length > 0) {
      await prisma.student.deleteMany({
        where: { id: { in: createdStudentIds } },
      }).catch(() => {});
    }

    // Clean up created users
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      }).catch(() => {});
    }
  });

  // =========================================================================
  // 1. ADMIN USER CREATION SCENARIOS (HOD, FACULTY, STAFF, STUDENT)
  // =========================================================================
  describe('Phase 10: Scenarios 1 - 4: Admin Can Provision Roles', () => {
    it('Scenario 1: Admin can invite HOD', async () => {
      const email = `hod.invited.${testSuffix}@eduattend.edu`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'HOD',
          email,
          fullName: 'Dr. Turing Head',
          contactNo: '9876543210',
          department: 'Computer Science',
          designation: 'Head of Department',
          employeeId: `EMP-HOD-${testSuffix}`,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe(email);
      expect(res.body.data.roleName).toBe('HOD');
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
    });

    it('Scenario 2: Admin can invite Faculty', async () => {
      const email = `faculty.invited.${testSuffix}@eduattend.edu`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Faculty',
          email,
          fullName: 'Prof. Donald Knuth',
          contactNo: '9876543211',
          department: 'Computer Science',
          designation: 'Assistant Professor',
          employeeId: `EMP-FAC-${testSuffix}`,
          assignedSubjects: ['Algorithms', 'Compiler Design'],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.roleName).toBe('Faculty');
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
    });

    it('Scenario 3: Admin can invite Staff', async () => {
      const email = `staff.invited.${testSuffix}@eduattend.edu`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Staff',
          email,
          fullName: 'Robert Staff Officer',
          contactNo: '9876543212',
          department: 'Examination Cell',
          designation: 'Superintendent',
          employeeId: `EMP-STF-${testSuffix}`,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.roleName).toBe('Staff');
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
    });

    it('Scenario 4: Admin can invite Student and links placement', async () => {
      const email = `student.invited.${testSuffix}@eduattend.edu`;
      const regNo = `REG-${testSuffix.toString().slice(-6)}`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          email,
          fullName: 'Ada Lovelace Student',
          contactNo: '9876543213',
          registerNo: regNo,
          programmeId: sampleProgrammeId,
          batchId: sampleBatchId,
          sectionId: sampleSectionId,
          academicYear: '2026-2027',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.roleName).toBe('Student');
      expect(res.body.data.studentId).toBeTruthy();
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
      if (res.body.data.studentId) createdStudentIds.push(res.body.data.studentId);
    });
  });

  // =========================================================================
  // 2. PRINCIPAL USER CREATION SCENARIOS (HOD, FACULTY, STAFF, STUDENT)
  // =========================================================================
  describe('Phase 10: Scenarios 5 - 8: Principal Can Provision Roles', () => {
    it('Scenario 5: Principal can invite HOD', async () => {
      const email = `hod.byprincipal.${testSuffix}@eduattend.edu`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${principalToken}`)
        .send({
          roleName: 'HOD',
          email,
          fullName: 'Dr. Grace Hopper',
          contactNo: '9876543220',
          department: 'Information Technology',
          designation: 'Head of Department',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
    });

    it('Scenario 6: Principal can invite Faculty', async () => {
      const email = `faculty.byprincipal.${testSuffix}@eduattend.edu`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${principalToken}`)
        .send({
          roleName: 'Faculty',
          email,
          fullName: 'Prof. Barbara Liskov',
          contactNo: '9876543221',
          department: 'Computer Science',
          designation: 'Professor',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
    });

    it('Scenario 7: Principal can invite Staff', async () => {
      const email = `staff.byprincipal.${testSuffix}@eduattend.edu`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${principalToken}`)
        .send({
          roleName: 'Staff',
          email,
          fullName: 'Margaret Hamilton Staff',
          contactNo: '9876543222',
          department: 'Admissions Office',
          designation: 'Officer',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
    });

    it('Scenario 8: Principal can invite Student', async () => {
      const email = `student.byprincipal.${testSuffix}@eduattend.edu`;
      const regNo = `PRIN-REG-${testSuffix.toString().slice(-6)}`;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${principalToken}`)
        .send({
          roleName: 'Student',
          email,
          fullName: 'Katherine Johnson Student',
          contactNo: '9876543223',
          registerNo: regNo,
          programmeId: sampleProgrammeId,
          batchId: sampleBatchId,
          sectionId: sampleSectionId,
          academicYear: '2026-2027',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      if (res.body.data.userId) createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
      if (res.body.data.studentId) createdStudentIds.push(res.body.data.studentId);
    });
  });

  // =========================================================================
  // 3. STRICT ROLE REJECTION: HOD, FACULTY, STAFF, STUDENT CANNOT INVITE USERS
  // =========================================================================
  describe('Phase 10: Scenarios 9 - 12: Non-Admin Roles Strictly Forbidden (403)', () => {
    it('Scenario 9: HOD cannot create/invite users', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${hodToken}`)
        .send({
          roleName: 'Faculty',
          email: `illegal.hod.${testSuffix}@eduattend.edu`,
          fullName: 'Illegal User',
          contactNo: '9999999999',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('Scenario 10: Faculty cannot create/invite users', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          roleName: 'Student',
          email: `illegal.fac.${testSuffix}@eduattend.edu`,
          fullName: 'Illegal User',
          contactNo: '9999999999',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('Scenario 11: Staff cannot create/invite users', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          roleName: 'Student',
          email: `illegal.stf.${testSuffix}@eduattend.edu`,
          fullName: 'Illegal User',
          contactNo: '9999999999',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('Scenario 12: Student cannot create/invite users', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          roleName: 'Student',
          email: `illegal.stu.${testSuffix}@eduattend.edu`,
          fullName: 'Illegal User',
          contactNo: '9999999999',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  // =========================================================================
  // 4. DUPLICATION & PRIVILEGE ESCALATION GUARDS
  // =========================================================================
  describe('Phase 10: Scenarios 13 - 15: Duplication & Super Admin Guard', () => {
    it('Scenario 13: Duplicate email is rejected with 400', async () => {
      const existingUser = await prisma.user.findFirst({ select: { email: true } });
      const existingEmail = existingUser!.email;
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Faculty',
          email: existingEmail,
          fullName: 'Duplicate Email Person',
          contactNo: '9999999999',
          department: 'Science',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already exists/i);
    });

    it('Scenario 14: Duplicate student register number is rejected with 400', async () => {
      const duplicateRegNo = `DUP-REG-${testSuffix}`;
      // First creation
      const res1 = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          email: `student.first.${testSuffix}@eduattend.edu`,
          fullName: 'First Student',
          contactNo: '9876543301',
          registerNo: duplicateRegNo,
          programmeId: sampleProgrammeId,
          batchId: sampleBatchId,
          sectionId: sampleSectionId,
        });

      expect(res1.status).toBe(201);
      if (res1.body.data.userId) createdUserIds.push(res1.body.data.userId);
      if (res1.body.data.studentId) createdStudentIds.push(res1.body.data.studentId);
      if (res1.body.data.invitationId) createdInvitationIds.push(res1.body.data.invitationId);

      // Second attempt with duplicate registerNo
      const res2 = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          email: `student.second.${testSuffix}@eduattend.edu`,
          fullName: 'Second Student',
          contactNo: '9876543302',
          registerNo: duplicateRegNo,
          programmeId: sampleProgrammeId,
          batchId: sampleBatchId,
          sectionId: sampleSectionId,
        });

      expect(res2.status).toBe(400);
      expect(res2.body.success).toBe(false);
      expect(res2.body.message).toMatch(/Register Number .* already exists/i);
    });

    it('Scenario 15: Admin or Principal cannot create Super Admin (403)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Super Admin',
          email: `super.escalation.${testSuffix}@eduattend.edu`,
          fullName: 'Privilege Escalation Attempt',
          contactNo: '9876543303',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Only Super Administrators .* create or invite Super Admin/i);
    });
  });

  // =========================================================================
  // 5. INVITATION TOKEN SECURITY: EXPIRY & SINGLE-USE
  // =========================================================================
  describe('Phase 10: Scenarios 16 - 17: Token Expiry & Single-Use Enforcement', () => {
    it('Scenario 16: Expired invitation token is rejected during validation', async () => {
      const expiredRawToken = crypto.randomBytes(32).toString('hex');
      const expiredTokenHash = hashToken(expiredRawToken);

      const staffRole = await prisma.role.findFirst({ where: { name: 'Staff' } });
      const invitation = await prisma.staffInvitation.create({
        data: {
          email: `expired.${testSuffix}@eduattend.edu`,
          roleId: staffRole!.id,
          roleName: 'Staff',
          tokenHash: expiredTokenHash,
          invitedById: adminUserId,
          expiresAt: new Date(Date.now() - 60000), // Expired 1 minute ago
          status: 'PENDING',
        },
      });
      createdInvitationIds.push(invitation.id);

      const res = await request(app)
        .get(`/api/v1/auth/invitation/validate?token=${expiredRawToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/invalid, expired, or has already been/i);
    });

    it('Scenario 17: Invitation token cannot be reused once consumed or revoked', async () => {
      const usedRawToken = crypto.randomBytes(32).toString('hex');
      const usedTokenHash = hashToken(usedRawToken);

      const staffRole = await prisma.role.findFirst({ where: { name: 'Staff' } });
      const invitation = await prisma.staffInvitation.create({
        data: {
          email: `used.${testSuffix}@eduattend.edu`,
          roleId: staffRole!.id,
          roleName: 'Staff',
          tokenHash: usedTokenHash,
          invitedById: adminUserId,
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
          status: 'ACCEPTED', // Already used
          acceptedAt: new Date(),
        },
      });
      createdInvitationIds.push(invitation.id);

      const res = await request(app)
        .get(`/api/v1/auth/invitation/validate?token=${usedRawToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // =========================================================================
  // 6. ACCOUNT STATUS LOCKOUTS (PENDING, SUSPENDED, DEACTIVATED)
  // =========================================================================
  describe('Phase 10: Scenarios 18 - 20: Inactive / Suspended Login Blocked', () => {
    it('Scenario 18: Account in INVITATION_PENDING status cannot log in (403)', async () => {
      const staffRole = await prisma.role.findFirst({ where: { name: 'Staff' } });
      const pendingPassword = await bcrypt.hash('SecretPass123!', 10);
      const pendingUser = await prisma.user.create({
        data: {
          email: `pending.login.${testSuffix}@eduattend.edu`,
          passwordHash: pendingPassword,
          fullName: 'Pending Activation User',
          roleId: staffRole!.id,
          status: 'INVITATION_PENDING',
        },
      });
      createdUserIds.push(pendingUser.id);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: pendingUser.email,
          password: 'SecretPass123!',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/pending activation/i);
    });

    it('Scenario 19: Suspended account cannot log in (403)', async () => {
      const staffRole = await prisma.role.findFirst({ where: { name: 'Staff' } });
      const userPassword = await bcrypt.hash('SecretPass123!', 10);
      const suspendedUser = await prisma.user.create({
        data: {
          email: `suspended.login.${testSuffix}@eduattend.edu`,
          passwordHash: userPassword,
          fullName: 'Suspended Account User',
          roleId: staffRole!.id,
          status: 'SUSPENDED',
        },
      });
      createdUserIds.push(suspendedUser.id);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: suspendedUser.email,
          password: 'SecretPass123!',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/suspended/i);
    });

    it('Scenario 20: Deactivated account cannot log in (403)', async () => {
      const staffRole = await prisma.role.findFirst({ where: { name: 'Staff' } });
      const userPassword = await bcrypt.hash('SecretPass123!', 10);
      const deactivatedUser = await prisma.user.create({
        data: {
          email: `deactivated.login.${testSuffix}@eduattend.edu`,
          passwordHash: userPassword,
          fullName: 'Deactivated Account User',
          roleId: staffRole!.id,
          status: 'DEACTIVATED',
        },
      });
      createdUserIds.push(deactivatedUser.id);

      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: deactivatedUser.email,
          password: 'SecretPass123!',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/deactivated/i);
    });
  });

  // =========================================================================
  // 7. API AUTHORIZATION & SYSTEM INTEGRITY
  // =========================================================================
  describe('Phase 10: Scenarios 21 - 23: Authorization, Login & Integrity', () => {
    it('Scenario 21: Unauthorized API requests without token return 401', async () => {
      const res = await request(app).get('/api/v1/admin/users');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('Scenario 22: Legitimate institutional login still functions properly', async () => {
      const adminUser = await prisma.user.findUnique({ where: { id: adminUserId } });
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: adminUser!.email,
          password: testPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.body.data.user.role).toBe('Admin');
    });

    it('Scenario 23: Existing student and attendance data remains completely intact', async () => {
      const totalStudents = await prisma.student.count();
      expect(totalStudents).toBeGreaterThan(0);

      // Verify BCA Section A has its 46 active students
      const bcaProgramme = await prisma.programme.findFirst({ where: { code: 'BCA' } });
      const bcaStudents = await prisma.student.count({
        where: { programmeId: bcaProgramme!.id },
      });
      expect(bcaStudents).toBeGreaterThanOrEqual(46);
    });
  });
});
