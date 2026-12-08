import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';
import bcrypt from 'bcryptjs';

describe('Admin Provisioning Cascading Dropdowns & Validation Suite', () => {
  let adminToken = '';
  let superAdminToken = '';
  let principalToken = '';
  let facultyToken = '';

  let validProgrammeId = '';
  let validBatchId = '';
  let validSectionId = '';
  let otherProgrammeId = '';
  let otherBatchId = '';

  const testSuffix = Date.now().toString().slice(-6);
  const testPassword = 'Password123!';

  // Cleanup tracking
  const createdUserIds: string[] = [];
  const createdStudentIds: string[] = [];
  const createdInvitationIds: string[] = [];

  beforeAll(async () => {
    const hashedPassword = await bcrypt.hash(testPassword, 10);

    // 1. Roles
    const [adminRole, superAdminRole, principalRole, facultyRole] = await Promise.all([
      prisma.role.findFirst({ where: { name: 'Admin' } }),
      prisma.role.findFirst({ where: { name: 'Super Admin' } }),
      prisma.role.findFirst({ where: { name: 'Principal' } }),
      prisma.role.findFirst({ where: { name: 'Faculty' } }),
    ]);

    // 2. Setup Super Admin
    let superAdmin = await prisma.user.findFirst({ where: { roleId: superAdminRole!.id, status: 'ACTIVE' } });
    if (!superAdmin) {
      superAdmin = await prisma.user.create({
        data: {
          email: `superadmin.cascade.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Institutional Super Admin',
          roleId: superAdminRole!.id,
          status: 'ACTIVE',
        },
      });
      createdUserIds.push(superAdmin.id);
    }
    const saLogin = await request(app).post('/api/v1/auth/login').send({
      email: superAdmin.email,
      password: testPassword,
    });
    superAdminToken = saLogin.body?.data?.accessToken;

    // 3. Setup Admin
    let admin = await prisma.user.findFirst({ where: { roleId: adminRole!.id, status: 'ACTIVE' } });
    if (!admin) {
      admin = await prisma.user.create({
        data: {
          email: `admin.cascade.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Campus Admin',
          roleId: adminRole!.id,
          status: 'ACTIVE',
        },
      });
      createdUserIds.push(admin.id);
    }
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: admin.email,
      password: testPassword,
    });
    adminToken = adminLogin.body?.data?.accessToken;

    // 4. Setup Principal
    let principal = await prisma.user.findFirst({ where: { roleId: principalRole!.id, status: 'ACTIVE' } });
    if (!principal) {
      principal = await prisma.user.create({
        data: {
          email: `principal.cascade.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Principal Dean',
          roleId: principalRole!.id,
          status: 'ACTIVE',
        },
      });
      createdUserIds.push(principal.id);
    }
    const prinLogin = await request(app).post('/api/v1/auth/login').send({
      email: principal.email,
      password: testPassword,
    });
    principalToken = prinLogin.body?.data?.accessToken;

    // 5. Setup Faculty (non-admin)
    let faculty = await prisma.user.findFirst({ where: { roleId: facultyRole!.id, status: 'ACTIVE' } });
    if (!faculty) {
      faculty = await prisma.user.create({
        data: {
          email: `faculty.cascade.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Faculty Member',
          roleId: facultyRole!.id,
          status: 'ACTIVE',
        },
      });
      createdUserIds.push(faculty.id);
    }
    const facLogin = await request(app).post('/api/v1/auth/login').send({
      email: faculty.email,
      password: testPassword,
    });
    facultyToken = facLogin.body?.data?.accessToken;

    // 6. Fetch / ensure sample programmes, batches, sections
    const progBCA = await prisma.programme.findFirst({ where: { code: 'BCA' } });
    validProgrammeId = progBCA?.id || '';

    const batch = await prisma.batch.findFirst({
      where: { programmeId: validProgrammeId, isActive: true },
    });
    validBatchId = batch?.id || '';

    const section = await prisma.section.findFirst({
      where: { batchId: validBatchId, isActive: true },
    });
    validSectionId = section?.id || '';

    const otherProg = await prisma.programme.findFirst({
      where: { id: { not: validProgrammeId }, isActive: true },
    });
    if (otherProg) {
      otherProgrammeId = otherProg.id;
      const otherBatch = await prisma.batch.findFirst({
        where: { programmeId: otherProgrammeId, isActive: true },
      });
      otherBatchId = otherBatch?.id || '';
    }
  });

  afterAll(async () => {
    // Cleanup created test records
    if (createdStudentIds.length > 0) {
      await prisma.student.deleteMany({ where: { id: { in: createdStudentIds } } }).catch(() => {});
    }
    if (createdInvitationIds.length > 0) {
      await prisma.staffInvitation.deleteMany({ where: { id: { in: createdInvitationIds } } }).catch(() => {});
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
    }
  });

  describe('1. Institutional Departments & Cascading Dropdown APIs', () => {
    it('GET /api/v1/masters/departments should return active institutional departments', async () => {
      const res = await request(app)
        .get('/api/v1/masters/departments')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data).toContain('School of Computing Sciences');
    });

    it('GET /api/v1/masters/cascade should return departments and programmes', async () => {
      const res = await request(app)
        .get('/api/v1/masters/cascade')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.departments)).toBe(true);
      expect(Array.isArray(res.body.data.programmes)).toBe(true);
    });

    it('GET /api/v1/masters/cascade?department=School of Computing Sciences should only return programmes of that department', async () => {
      const res = await request(app)
        .get('/api/v1/masters/cascade')
        .query({ department: 'School of Computing Sciences' })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.programmes.length).toBeGreaterThan(0);
      res.body.data.programmes.forEach((p: any) => {
        expect(p.department).toBe('School of Computing Sciences');
      });
    });

    it('GET /api/v1/masters/cascade with programmeId should return batches for that programme', async () => {
      const res = await request(app)
        .get('/api/v1/masters/cascade')
        .query({ programmeId: validProgrammeId })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.batches)).toBe(true);
      expect(res.body.data.batches.length).toBeGreaterThan(0);
      res.body.data.batches.forEach((b: any) => {
        expect(b.programmeId).toBe(validProgrammeId);
      });
    });

    it('GET /api/v1/masters/cascade with batchId should return sections for that batch', async () => {
      const res = await request(app)
        .get('/api/v1/masters/cascade')
        .query({ batchId: validBatchId })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.sections)).toBe(true);
      expect(res.body.data.sections.length).toBeGreaterThan(0);
      res.body.data.sections.forEach((s: any) => {
        expect(s.batchId).toBe(validBatchId);
      });
    });
  });

  describe('2. User Provisioning Authorization & Privilege Escalation Prevention', () => {
    it('Unauthorized users without valid JWT cannot access provisioning', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .send({ roleName: 'Student', fullName: 'Test', email: 'test@eduattend.edu' });

      expect(res.status).toBe(401);
    });

    it('Faculty role cannot access user provisioning (returns 403)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Test Student',
          email: `unauth.student.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          registerNo: `UNAUTH-${testSuffix}`,
          programmeId: validProgrammeId,
          batchId: validBatchId,
          sectionId: validSectionId,
        });

      expect(res.status).toBe(403);
    });

    it('Ordinary Admin CANNOT invite Super Admin (returns 403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Super Admin',
          fullName: 'Escalation Attempt',
          email: `escalate.superadmin.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'Administration',
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Super Administrators');
    });

    it('Ordinary Admin CANNOT invite Admin without Super Admin authority (returns 403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Admin',
          fullName: 'Escalation Admin Attempt',
          email: `escalate.admin.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'Administration',
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Super Administrators');
    });
  });

  describe('3. Student Provisioning Academic Integrity Validation', () => {
    it('should reject student provisioning with missing academic fields (returns 400)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Incomplete Student',
          email: `missing.fields.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          // missing registerNo, programmeId, batchId, sectionId
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('mandatory for Student registration');
    });

    it('should reject student provisioning with non-existent Programme (returns 400)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Bad Programme Student',
          email: `bad.prog.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          registerNo: `REG-BADPROG-${testSuffix}`,
          programmeId: 'non-existent-programme-uuid',
          batchId: validBatchId,
          sectionId: validSectionId,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Academic Programme does not exist');
    });

    it('should reject student provisioning when Batch does not belong to selected Programme (returns 400)', async () => {
      if (!otherProgrammeId || !validBatchId) return;

      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Mismatched Batch Student',
          email: `mismatch.batch.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          registerNo: `REG-MISBATCH-${testSuffix}`,
          programmeId: otherProgrammeId, // wrong programme!
          batchId: validBatchId, // belongs to validProgrammeId
          sectionId: validSectionId,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('does not belong to the selected Programme');
    });

    it('should reject student provisioning when Section does not belong to selected Batch (returns 400)', async () => {
      if (!otherBatchId || !validSectionId) return;

      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Mismatched Section Student',
          email: `mismatch.sec.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          registerNo: `REG-MISSEC-${testSuffix}`,
          programmeId: otherProgrammeId,
          batchId: otherBatchId, // valid batch for otherProgrammeId
          sectionId: validSectionId, // belongs to validBatchId -> section-batch mismatch!
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('does not belong to the selected Batch');
    });
  });

  describe('4. End-to-End User Creation, Duplicate Prevention & Database Persistence', () => {
    const studentEmail = `student.success.${testSuffix}@eduattend.edu`;
    const studentRegNo = `24BCA${testSuffix}`;

    it('should successfully provision a Student with valid cascading hierarchy', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Aarav Eswaran',
          email: studentEmail,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          registerNo: studentRegNo,
          programmeId: validProgrammeId,
          batchId: validBatchId,
          sectionId: validSectionId,
          academicYear: '2026-2027',
          gender: 'Male',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe(studentEmail);
      expect(res.body.data.userId).toBeDefined();

      createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);
      if (res.body.data.studentId) createdStudentIds.push(res.body.data.studentId);

      // Verify User in DB
      const user = await prisma.user.findUnique({ where: { email: studentEmail } });
      expect(user).toBeDefined();
      expect(user?.status).toBe('INVITATION_PENDING');

      // Verify Student in DB
      const student = await prisma.student.findUnique({ where: { registerNo: studentRegNo } });
      expect(student).toBeDefined();
      expect(student?.programmeId).toBe(validProgrammeId);
      expect(student?.batchId).toBe(validBatchId);
      expect(student?.sectionId).toBe(validSectionId);
    });

    it('should prevent duplicate student email (returns 400)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Duplicate Email Student',
          email: studentEmail, // same email!
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          registerNo: `DIFF-REG-${testSuffix}`,
          programmeId: validProgrammeId,
          batchId: validBatchId,
          sectionId: validSectionId,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('already exists');
    });

    it('should prevent duplicate student Register Number (returns 400)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Student',
          fullName: 'Duplicate Reg Student',
          email: `different.email.${testSuffix}@eduattend.edu`,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          registerNo: studentRegNo, // same register number!
          programmeId: validProgrammeId,
          batchId: validBatchId,
          sectionId: validSectionId,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Register Number');
      expect(res.body.message).toContain('already exists');
    });

    it('should successfully provision a Faculty member with assigned department', async () => {
      const facultyEmail = `faculty.prof.${testSuffix}@eduattend.edu`;
      const employeeId = `FAC-${testSuffix}`;

      const res = await request(app)
        .post('/api/v1/admin/users/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleName: 'Faculty',
          fullName: 'Prof. Marcus Brody',
          email: facultyEmail,
          contactNo: '9876543210',
          department: 'School of Computing Sciences',
          designation: 'Assistant Professor',
          employeeId,
          assignedSubjects: ['Data Structures', 'Cloud Systems'],
          assignedClasses: ['BCA Sec A'],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.userId).toBeDefined();

      createdUserIds.push(res.body.data.userId);
      if (res.body.data.invitationId) createdInvitationIds.push(res.body.data.invitationId);

      // Verify User in DB
      const user = await prisma.user.findUnique({ where: { email: facultyEmail } });
      expect(user).toBeDefined();
      expect(user?.department).toBe('School of Computing Sciences');
    });
  });
});

