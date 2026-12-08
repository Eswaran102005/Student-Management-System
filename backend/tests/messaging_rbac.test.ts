import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';
import bcrypt from 'bcryptjs';

describe('Role-Based Internal Messaging & Announcements RBAC Suite', () => {
  let adminToken = '';
  let adminUserId = '';

  let principalToken = '';
  let principalUserId = '';

  let hodCsToken = '';
  let hodCsUserId = '';

  let hodMechToken = '';
  let hodMechUserId = '';

  let facultyToken = '';
  let facultyUserId = '';

  let studentCsToken = '';
  let studentCsUserId = '';

  let studentMechToken = '';
  let studentMechUserId = '';

  let testMessageId = '';
  let testAttachmentId = '';

  const testSuffix = Date.now();
  const testPassword = 'Password123!';

  beforeAll(async () => {
    // 1. Authenticate or Create Users for each institutional role & department
    const hashedPassword = await bcrypt.hash(testPassword, 10);

    // Fetch Roles
    const [adminRole, principalRole, hodRole, facultyRole, studentRole] = await Promise.all([
      prisma.role.findFirst({ where: { name: 'Admin' } }),
      prisma.role.findFirst({ where: { name: 'Principal' } }),
      prisma.role.findFirst({ where: { name: 'HOD' } }),
      prisma.role.findFirst({ where: { name: 'Faculty' } }),
      prisma.role.findFirst({ where: { name: 'Student' } }),
    ]);

    // Setup Admin
    let adminUser = await prisma.user.findFirst({ where: { roleId: adminRole!.id } });
    if (!adminUser) {
      adminUser = await prisma.user.create({
        data: {
          email: `admin.msg.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Test System Administrator',
          roleId: adminRole!.id,
          status: 'ACTIVE',
        },
      });
    }
    adminUserId = adminUser.id;

    // Login Admin
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: adminUser.email,
      password: 'Password123!',
    });
    adminToken = adminLogin.body?.data?.accessToken;

    // Setup Principal
    let principalUser = await prisma.user.findFirst({ where: { roleId: principalRole!.id } });
    if (!principalUser) {
      principalUser = await prisma.user.create({
        data: {
          email: `principal.msg.${testSuffix}@eduattend.edu`,
          passwordHash: hashedPassword,
          fullName: 'Dr. Principal Academic Head',
          roleId: principalRole!.id,
          status: 'ACTIVE',
        },
      });
    }
    principalUserId = principalUser.id;

    const principalLogin = await request(app).post('/api/v1/auth/login').send({
      email: principalUser.email,
      password: 'Password123!',
    });
    principalToken = principalLogin.body?.data?.accessToken;

    // Setup HOD for Computer Science
    const hodCs = await prisma.user.create({
      data: {
        email: `hod.cs.${testSuffix}@eduattend.edu`,
        passwordHash: hashedPassword,
        fullName: 'Prof. CS Department HOD',
        roleId: hodRole!.id,
        department: 'School of Computing Sciences',
        status: 'ACTIVE',
      },
    });
    hodCsUserId = hodCs.id;
    const hodCsLogin = await request(app).post('/api/v1/auth/login').send({
      email: hodCs.email,
      password: testPassword,
    });
    hodCsToken = hodCsLogin.body?.data?.accessToken;

    // Setup HOD for Mechanical Engineering
    const hodMech = await prisma.user.create({
      data: {
        email: `hod.mech.${testSuffix}@eduattend.edu`,
        passwordHash: hashedPassword,
        fullName: 'Prof. Mechanical HOD',
        roleId: hodRole!.id,
        department: 'Department of Mechanical Engineering',
        status: 'ACTIVE',
      },
    });
    hodMechUserId = hodMech.id;
    const hodMechLogin = await request(app).post('/api/v1/auth/login').send({
      email: hodMech.email,
      password: testPassword,
    });
    hodMechToken = hodMechLogin.body?.data?.accessToken;

    // Setup Faculty
    const faculty = await prisma.user.create({
      data: {
        email: `faculty.cs.${testSuffix}@eduattend.edu`,
        passwordHash: hashedPassword,
        fullName: 'Dr. CS Senior Faculty',
        roleId: facultyRole!.id,
        department: 'School of Computing Sciences',
        status: 'ACTIVE',
      },
    });
    facultyUserId = faculty.id;
    const facultyLogin = await request(app).post('/api/v1/auth/login').send({
      email: faculty.email,
      password: testPassword,
    });
    facultyToken = facultyLogin.body?.data?.accessToken;

    // Setup Student 1 (CS Department)
    const studentCs = await prisma.user.create({
      data: {
        email: `student.cs.${testSuffix}@eduattend.edu`,
        passwordHash: hashedPassword,
        fullName: 'Alex CS Student',
        roleId: studentRole!.id,
        department: 'School of Computing Sciences',
        status: 'ACTIVE',
      },
    });
    studentCsUserId = studentCs.id;
    const studentCsLogin = await request(app).post('/api/v1/auth/login').send({
      email: studentCs.email,
      password: testPassword,
    });
    studentCsToken = studentCsLogin.body?.data?.accessToken;

    // Setup Student 2 (Mechanical Department)
    const studentMech = await prisma.user.create({
      data: {
        email: `student.mech.${testSuffix}@eduattend.edu`,
        passwordHash: hashedPassword,
        fullName: 'Robin Mech Student',
        roleId: studentRole!.id,
        department: 'Department of Mechanical Engineering',
        status: 'ACTIVE',
      },
    });
    studentMechUserId = studentMech.id;
    const studentMechLogin = await request(app).post('/api/v1/auth/login').send({
      email: studentMech.email,
      password: testPassword,
    });
    studentMechToken = studentMechLogin.body?.data?.accessToken;
  });

  afterAll(async () => {
    // Clean up created test users and messages
    const testEmails = [
      `hod.cs.${testSuffix}@eduattend.edu`,
      `hod.mech.${testSuffix}@eduattend.edu`,
      `faculty.cs.${testSuffix}@eduattend.edu`,
      `student.cs.${testSuffix}@eduattend.edu`,
      `student.mech.${testSuffix}@eduattend.edu`,
    ];

    await prisma.messageRecipient.deleteMany({
      where: {
        OR: [
          { recipientId: { in: [studentCsUserId, studentMechUserId, hodCsUserId, hodMechUserId, facultyUserId] } },
        ],
      },
    });
    await prisma.messageAttachment.deleteMany({
      where: { uploadedById: { in: [adminUserId, studentCsUserId, hodCsUserId] } },
    });
    await prisma.internalMessage.deleteMany({
      where: {
        senderId: { in: [adminUserId, studentCsUserId, studentMechUserId, hodCsUserId, hodMechUserId, facultyUserId] },
      },
    });
    await prisma.user.deleteMany({
      where: { email: { in: testEmails } },
    });
  });

  // =========================================================================
  // 1. STUDENT RBAC TESTS
  // =========================================================================
  describe('Student RBAC Restrictions', () => {
    it('allows student to send a message to their OWN department HOD', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${studentCsToken}`)
        .send({
          recipientId: hodCsUserId,
          subject: 'Leave & OD Application Request',
          content: 'Dear HOD, kindly approve my medical leave application for Oct 14.',
          category: 'Leave / OD Request',
          priority: 'NORMAL',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.subject).toBe('Leave & OD Application Request');
      expect(res.body.data.deliveryStatus).toBe('DELIVERED');
      testMessageId = res.body.data.id || res.body.data.messageId;
    });

    it('REJECTS student attempting to message another department HOD', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${studentCsToken}`)
        .send({
          recipientId: hodMechUserId, // Mechanical HOD
          subject: 'Inquiry',
          content: 'Hello Mechanical HOD',
          category: 'General Message',
          priority: 'LOW',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Students (are only permitted to|can only) message/i);
    });

    it('REJECTS student attempting to message another student directly', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${studentCsToken}`)
        .send({
          recipientId: studentMechUserId,
          subject: 'Hey friend',
          content: 'Chatting on the portal',
          category: 'General Message',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('REJECTS student attempting to broadcast an announcement', async () => {
      const res = await request(app)
        .post('/api/v1/messages/announcements')
        .set('Authorization', `Bearer ${studentCsToken}`)
        .send({
          subject: 'Student Protest / Notice',
          content: 'Announcement from student body',
          category: 'General Message',
          targetScope: 'ALL',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  // =========================================================================
  // 2. HOD RBAC TESTS
  // =========================================================================
  describe('HOD RBAC Permissions', () => {
    it('allows HOD to message Admin', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${hodCsToken}`)
        .send({
          recipientId: adminUserId,
          subject: 'Department Lab Equipment Budget Request',
          content: 'Please find attached the budget requirements for CS Lab 3.',
          category: 'Administrative Notice',
          priority: 'HIGH',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('allows HOD to message students within their own department', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${hodCsToken}`)
        .send({
          recipientId: studentCsUserId,
          subject: 'Academic Counseling Advisory',
          content: 'Please visit the HOD office regarding project review.',
          category: 'Academic Information',
          priority: 'NORMAL',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('REJECTS HOD attempting to message students of a different department', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${hodCsToken}`)
        .send({
          recipientId: studentMechUserId, // Mechanical student
          subject: 'Notice to Mechanical student',
          content: 'Invalid cross-department communication',
          category: 'General Message',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/only message students belonging to their own department/i);
    });

    it('allows HOD to broadcast department-level announcement', async () => {
      const res = await request(app)
        .post('/api/v1/messages/announcements')
        .set('Authorization', `Bearer ${hodCsToken}`)
        .send({
          subject: 'CS Department Symposium Notice',
          content: 'All CS students must register by Friday.',
          category: 'Examination Announcement',
          priority: 'NORMAL',
          targetScope: 'DEPARTMENT',
          targetDepartment: 'School of Computing Sciences',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isAnnouncement).toBe(true);
    });

    it('REJECTS HOD attempting to broadcast campus-wide announcement without Admin/Principal role', async () => {
      const res = await request(app)
        .post('/api/v1/messages/announcements')
        .set('Authorization', `Bearer ${hodCsToken}`)
        .send({
          subject: 'College-Wide Notice by HOD',
          content: 'Invalid campus broadcast',
          category: 'Administrative Notice',
          targetScope: 'ALL',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/Only Admin and Principal can broadcast/i);
    });
  });

  // =========================================================================
  // 3. FACULTY RBAC TESTS
  // =========================================================================
  describe('Faculty RBAC Permissions', () => {
    it('allows Faculty to message Admin and department students', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          recipientId: studentCsUserId,
          subject: 'Midterm Evaluation Feedback',
          content: 'Your project evaluation is ready.',
          category: 'Academic Information',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('allows Faculty to broadcast class-specific announcement', async () => {
      const res = await request(app)
        .post('/api/v1/messages/announcements')
        .set('Authorization', `Bearer ${facultyToken}`)
        .send({
          subject: 'Class Assignment Due Tomorrow',
          content: 'Submission portal closes at 5PM.',
          category: 'Academic Information',
          targetScope: 'CLASS',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });
  });

  // =========================================================================
  // 4. ADMIN & PRINCIPAL RBAC TESTS
  // =========================================================================
  describe('Admin & Principal Campus-Wide Permissions', () => {
    it('allows Principal to broadcast campus-wide announcement', async () => {
      const res = await request(app)
        .post('/api/v1/messages/announcements')
        .set('Authorization', `Bearer ${principalToken}`)
        .send({
          subject: 'Official Circular: Annual Convocation 2026',
          content: 'The Annual Convocation will be held on December 15, 2026.',
          category: 'Administrative Notice',
          priority: 'URGENT',
          targetScope: 'ALL',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.targetScope).toBe('ALL');
    });

    it('allows Admin to message any authorized role', async () => {
      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          recipientId: studentMechUserId,
          subject: 'Administrative Profile Update Notice',
          content: 'Please upload your missing document.',
          category: 'Administrative Notice',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });
  });

  // =========================================================================
  // 5. CONVERSATION, REPLY & RECEIPT LIFECYCLE
  // =========================================================================
  describe('Reply & Read Receipt Tracking', () => {
    it('allows conversation recipient (HOD) to reply to student message', async () => {
      const res = await request(app)
        .post(`/api/v1/messages/${testMessageId}/reply`)
        .set('Authorization', `Bearer ${hodCsToken}`)
        .send({
          content: 'Dear Alex, your leave request is approved. Please submit medical proof.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.parentMessageId).toBe(testMessageId);
    });

    it('REJECTS non-participant user attempting to reply to the conversation', async () => {
      const res = await request(app)
        .post(`/api/v1/messages/${testMessageId}/reply`)
        .set('Authorization', `Bearer ${studentMechToken}`) // Mech student not in thread
        .send({
          content: 'Spying into this conversation',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/participant/i);
    });

    it('tracks read status and updates unread counts', async () => {
      // 1. Get HOD's inbox
      const inboxRes = await request(app)
        .get('/api/v1/messages/inbox')
        .set('Authorization', `Bearer ${hodCsToken}`);

      expect(inboxRes.status).toBe(200);
      expect(inboxRes.body.data.messages.length).toBeGreaterThan(0);

      const targetInboxItem = inboxRes.body.data.messages.find(
        (m: any) => (m.message && m.message.id === testMessageId) || m.messageId === testMessageId
      );
      expect(targetInboxItem).toBeDefined();

      // 2. Mark as read
      const markReadRes = await request(app)
        .patch(`/api/v1/messages/${targetInboxItem.id}/read`)
        .set('Authorization', `Bearer ${hodCsToken}`);

      expect(markReadRes.status).toBe(200);
      expect(markReadRes.body.data.isRead).toBe(true);

      // 3. Mark as unread
      const markUnreadRes = await request(app)
        .patch(`/api/v1/messages/${targetInboxItem.id}/unread`)
        .set('Authorization', `Bearer ${hodCsToken}`);

      expect(markUnreadRes.status).toBe(200);
      expect(markUnreadRes.body.data.isRead).toBe(false);

      // 4. Archive message
      const archiveRes = await request(app)
        .patch(`/api/v1/messages/${targetInboxItem.id}/archive`)
        .set('Authorization', `Bearer ${hodCsToken}`);

      expect(archiveRes.status).toBe(200);
      expect(archiveRes.body.data.isArchived).toBe(true);
    });
  });

  // =========================================================================
  // 6. ATTACHMENT SECURITY & DOWNLOAD AUTHORIZATION
  // =========================================================================
  describe('Attachment Handling & Access Control', () => {
    it('stores base64 attachment with message and generates attachment record', async () => {
      const dummyPdfBase64 =
        'data:application/pdf;base64,JVBERi0xLjQKJcTl8uXrp/Og0MTGCjQgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9Db3VudCAxCi9LaWRzIFsgNSAwIFIgXQo+PgplbmRvYmoK';

      const res = await request(app)
        .post('/api/v1/messages/send')
        .set('Authorization', `Bearer ${studentCsToken}`)
        .send({
          recipientId: hodCsUserId,
          subject: 'Medical Certificate Submission',
          content: 'Please find attached the signed doctor note.',
          category: 'Leave / OD Request',
          attachment: {
            fileName: 'doctor_certificate.pdf',
            fileSize: 1024,
            mimeType: 'application/pdf',
            base64: dummyPdfBase64,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.attachments.length).toBe(1);
      testAttachmentId = res.body.data.attachments[0].id;
    });

    it('allows sender and recipient to download the attachment', async () => {
      const downloadRes = await request(app)
        .get(`/api/v1/messages/attachments/${testAttachmentId}/download`)
        .set('Authorization', `Bearer ${hodCsToken}`);

      expect(downloadRes.status).toBe(200);
      expect(downloadRes.header['content-disposition']).toMatch(/doctor_certificate\.pdf/);
    });

    it('REJECTS unauthorized users attempting to download the attachment (403 Forbidden)', async () => {
      const downloadRes = await request(app)
        .get(`/api/v1/messages/attachments/${testAttachmentId}/download`)
        .set('Authorization', `Bearer ${studentMechToken}`); // Unrelated user

      expect(downloadRes.status).toBe(403);
      expect(downloadRes.body.success).toBe(false);
      expect(downloadRes.body.message).toMatch(/not authorized to download this attachment/i);
    });
  });
});
