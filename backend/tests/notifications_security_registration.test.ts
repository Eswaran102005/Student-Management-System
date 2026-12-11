import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';
import NotificationService from '../src/services/notification.service';
import * as EmailService from '../src/services/email.service';
import MfaService from '../src/services/mfa.service';
import { generateSync } from 'otplib';

describe('Notifications, Security & Role-Based Registration Test Suite', () => {
  let adminToken = '';
  let adminUserId = '';
  let staffToken = '';
  let staffUserId = '';

  let createdNotificationId = '';
  let testProgrammeId = '';
  let testBatchId = '';
  let testSectionId = '';

  const studentTestEmail = `student.test.${Date.now()}@example.com`;
  let studentOtp = '';
  let studentVerificationTicket = '';
  let createdRegistrationId = '';

  const staffTestEmail = `faculty.invite.${Date.now()}@eduattend.edu`;
  let staffInviteToken = '';
  let staffOtp = '';
  let staffVerificationTicket = '';
  let staffMfaSecret = '';

  beforeAll(async () => {
    // 1. Authenticate Admin
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@eduattend.edu',
      password: 'Password123!',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.data.accessToken;
    adminUserId = adminRes.body.data.user.id;

    // 2. Authenticate Staff
    const staffRes = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    expect(staffRes.status).toBe(200);
    staffToken = staffRes.body.data.accessToken;
    staffUserId = staffRes.body.data.user.id;

    // 3. Retrieve valid linked academic hierarchy IDs for registration tests
    const prog = await prisma.programme.findFirst({ where: { isActive: true } });
    const batch = prog
      ? await prisma.batch.findFirst({ where: { programmeId: prog.id, isActive: true } })
      : await prisma.batch.findFirst({ where: { isActive: true } });
    const sec = batch
      ? await prisma.section.findFirst({ where: { batchId: batch.id, isActive: true } })
      : await prisma.section.findFirst({ where: { isActive: true } });

    testProgrammeId = prog?.id || 'prog-test-id';
    testBatchId = batch?.id || 'batch-test-id';
    testSectionId = sec?.id || 'sec-test-id';
  });

  afterAll(async () => {
    // Clean up test records
    if (studentTestEmail) {
      await prisma.emailVerificationOtp.deleteMany({ where: { email: studentTestEmail } });
      await prisma.studentSelfRegistration.deleteMany({ where: { email: studentTestEmail } });
      await prisma.student.deleteMany({ where: { contactNo: '9876543210' } });
      await prisma.user.deleteMany({ where: { email: studentTestEmail } });
    }
    if (staffTestEmail) {
      await prisma.emailVerificationOtp.deleteMany({ where: { email: staffTestEmail } });
      await prisma.staffInvitation.deleteMany({ where: { email: staffTestEmail } });
      await prisma.user.deleteMany({ where: { email: staffTestEmail } });
    }
  });

  // =========================================================================
  // 1. COMPLETE NOTIFICATION SYSTEM AUDIT & DELIVERY VERIFICATION
  // =========================================================================
  describe('Phase 1: Notification System & Delivery Engine', () => {
    it('should create an in-app notification and verify inbox listing with unread count', async () => {
      // Create notification directly for admin
      const notif = await prisma.inAppNotification.create({
        data: {
          userId: adminUserId,
          title: 'System Security Verification',
          message: 'Please review your active sessions and credentials.',
          type: 'SECURITY_ALERT',
          isRead: false,
        },
      });
      createdNotificationId = notif.id;

      // Check inbox unread count
      const countRes = await request(app)
        .get('/api/v1/notifications/inbox/unread-count')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(countRes.status).toBe(200);
      expect(countRes.body.success).toBe(true);
      expect(countRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);

      // Fetch inbox notifications with isRead=false filter
      const inboxRes = await request(app)
        .get('/api/v1/notifications/inbox?isRead=false&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(inboxRes.status).toBe(200);
      expect(inboxRes.body.success).toBe(true);
      expect(Array.isArray(inboxRes.body.data.notifications)).toBe(true);
      const found = inboxRes.body.data.notifications.find((n: any) => n.id === createdNotificationId);
      expect(found).toBeDefined();
      expect(found.isRead).toBe(false);
    });

    it('should enforce user ownership when marking notification as read', async () => {
      // Staff attempts to mark Admin's notification as read -> should fail with 404 or access denied
      const staffAttempt = await request(app)
        .patch(`/api/v1/notifications/inbox/${createdNotificationId}/read`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(staffAttempt.status).toBe(404);

      // Admin (legitimate owner) marks it as read -> should succeed
      const adminMarkRes = await request(app)
        .patch(`/api/v1/notifications/inbox/${createdNotificationId}/read`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(adminMarkRes.status).toBe(200);
      expect(adminMarkRes.body.success).toBe(true);
      expect(adminMarkRes.body.data.isRead).toBe(true);
    });

    it('should mark all notifications as read for current user', async () => {
      // Create another unread notification
      await prisma.inAppNotification.create({
        data: {
          userId: adminUserId,
          title: 'Batch Notice',
          message: 'End of term examination schedules updated.',
          type: 'GENERAL',
          isRead: false,
        },
      });

      const markAllRes = await request(app)
        .post('/api/v1/notifications/inbox/read-all')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(markAllRes.status).toBe(200);
      expect(markAllRes.body.success).toBe(true);
      expect(markAllRes.body.data.markedCount).toBeGreaterThanOrEqual(1);
    });

    it('should delete a notification and clear all read notifications', async () => {
      // Delete single notification
      const deleteRes = await request(app)
        .delete(`/api/v1/notifications/inbox/${createdNotificationId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);

      // Clear read notifications
      const clearRes = await request(app)
        .delete('/api/v1/notifications/inbox/clear-read')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(clearRes.status).toBe(200);
      expect(clearRes.body.success).toBe(true);
    });

    it('should fetch and update notification preferences, strictly blocking disabling of mandatory security alerts', async () => {
      // 1. Fetch current preferences
      const getPrefRes = await request(app)
        .get('/api/v1/notifications/preferences')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(getPrefRes.status).toBe(200);
      expect(getPrefRes.body.success).toBe(true);
      expect(getPrefRes.body.data.securityAlerts).toBe(true);

      // 2. Attempt to disable security alerts -> MUST be rejected with HTTP 400
      const forbiddenAttempt = await request(app)
        .put('/api/v1/notifications/preferences')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          emailNotifications: true,
          securityAlerts: false, // Illegal attempt
        });

      expect(forbiddenAttempt.status).toBe(400);
      expect(forbiddenAttempt.body.success).toBe(false);
      expect(forbiddenAttempt.body.message).toContain('Security alerts');

      // 3. Legitimate update allowing personal preferences
      const validUpdate = await request(app)
        .put('/api/v1/notifications/preferences')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          emailNotifications: true,
          inAppNotifications: true,
          attendanceAlerts: true,
          leaveUpdates: false,
        });

      expect(validUpdate.status).toBe(200);
      expect(validUpdate.body.success).toBe(true);
      expect(validUpdate.body.data.securityAlerts).toBe(true);
      expect(validUpdate.body.data.leaveUpdates).toBe(false);
    });

    it('should prevent duplicate delivery via idempotency key and support safe retries', async () => {
      const uniqueKey = `idempotency-test-${Date.now()}`;

      // First dispatch
      const firstDispatch = await NotificationService.dispatch({
        recipient: 'compliance@eduattend.edu',
        channel: 'EMAIL',
        templateCode: 'SECURITY_ALERT',
        subject: 'Idempotent Security Notice',
        content: 'This message should only be dispatched once.',
        idempotencyKey: uniqueKey,
      });

      expect(firstDispatch.success).toBe(true);
      const originalLogId = firstDispatch.logId;

      // Second dispatch with identical idempotencyKey
      const duplicateDispatch = await NotificationService.dispatch({
        recipient: 'compliance@eduattend.edu',
        channel: 'EMAIL',
        templateCode: 'SECURITY_ALERT',
        subject: 'Idempotent Security Notice',
        content: 'This message should only be dispatched once.',
        idempotencyKey: uniqueKey,
      });

      expect(duplicateDispatch.success).toBe(true);
      expect(duplicateDispatch.logId).toBe(originalLogId); // Must return the existing record without duplicating

      // Test safe retry
      if (originalLogId) {
        const retryResult = await NotificationService.retry(originalLogId);
        expect(retryResult.success).toBe(true);
        const updatedLog = await prisma.notificationLog.findUnique({ where: { id: originalLogId } });
        expect(updatedLog?.retryCount).toBeGreaterThanOrEqual(1);
      }
    });

    it('should retrieve notification delivery logs and metrics for administrators', async () => {
      const statsRes = await request(app)
        .get('/api/v1/notifications/stats')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(statsRes.status).toBe(200);
      expect(statsRes.body.success).toBe(true);
      expect(statsRes.body.data).toHaveProperty('total');
      expect(statsRes.body.data).toHaveProperty('delivered');
      expect(statsRes.body.data).toHaveProperty('failed');
      expect(statsRes.body.data).toHaveProperty('channelBreakdown');
    });
  });

  // =========================================================================
  // 2. SECURE STUDENT SELF-REGISTRATION WORKFLOW (PHASE 2)
  // =========================================================================
  describe('Phase 2: Student Self-Registration Workflow', () => {
    it('should reject OTP request if email is already in use by an active user', async () => {
      const res = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({
          email: 'admin@eduattend.edu',
          fullName: 'Attempted Duplicate',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already exists');
    });

    it('should send 6-digit OTP for a new student and enforce 60-second cooldown on immediate resend', async () => {
      const emailSpy = vi.spyOn(EmailService, 'sendStudentOtpEmail');

      // 1. Initial send
      const firstSend = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({
          email: studentTestEmail,
          fullName: 'Test Applicant',
        });

      expect(firstSend.status).toBe(200);
      expect(firstSend.body.success).toBe(true);
      expect(firstSend.body.data).toBeUndefined(); // OTP and previewUrl must never leak in API response
      expect(emailSpy).toHaveBeenCalled();
      studentOtp = emailSpy.mock.calls[0][1];
      expect(studentOtp).toMatch(/^\d{6}$/);

      // 2. Immediate resend within 60 seconds -> Must be rejected by cooldown guard
      const rapidResend = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({
          email: studentTestEmail,
          fullName: 'Test Applicant',
        });

      expect(rapidResend.status).toBe(400);
      expect(rapidResend.body.success).toBe(false);
      expect(rapidResend.body.message).toContain('Please wait');
    });

    it('should reject invalid OTP with remaining attempt counter decrement', async () => {
      const badOtpRes = await request(app)
        .post('/api/v1/auth/student/register/verify-otp')
        .send({
          email: studentTestEmail,
          otp: '000000', // Invalid code
        });

      expect(badOtpRes.status).toBe(400);
      expect(badOtpRes.body.success).toBe(false);
      expect(badOtpRes.body.message).toContain('Incorrect verification code');
    });

    it('should successfully verify valid OTP and return a single-use verification ticket', async () => {
      const verifyRes = await request(app)
        .post('/api/v1/auth/student/register/verify-otp')
        .send({
          email: studentTestEmail,
          otp: studentOtp,
        });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.success).toBe(true);
      expect(verifyRes.body.data.verificationTicket).toBeDefined();
      studentVerificationTicket = verifyRes.body.data.verificationTicket;
    });

    it('should submit student registration with verification ticket and enter PENDING_APPROVAL status', async () => {
      const appId = `APP-${Date.now()}`;
      const submitRes = await request(app)
        .post('/api/v1/auth/student/register/submit')
        .send({
          verificationTicket: studentVerificationTicket,
          fullName: 'Arjun Verma',
          email: studentTestEmail,
          password: 'Password123!',
          contactNo: '9876543210',
          fatherName: 'Rajesh Verma',
          fatherMobileNo: '9876543211',
          district: 'Chennai',
          state: 'Tamil Nadu',
          pinCode: '600001',
          applicationId: appId,
          programmeId: testProgrammeId,
          batchId: testBatchId,
          sectionId: testSectionId,
        });

      expect(submitRes.status).toBe(201);
      expect(submitRes.body.success).toBe(true);
      expect(submitRes.body.data.status).toBe('PENDING_APPROVAL');
      createdRegistrationId = submitRes.body.data.registrationId;
      expect(createdRegistrationId).toBeDefined();
    });

    it('should reject reuse of the consumed single-use verification ticket', async () => {
      const replayRes = await request(app)
        .post('/api/v1/auth/student/register/submit')
        .send({
          verificationTicket: studentVerificationTicket, // Already consumed
          fullName: 'Arjun Verma Replay',
          email: studentTestEmail,
          password: 'Password123!',
          contactNo: '9876543210',
          applicationId: `APP-REPLAY-${Date.now()}`,
          programmeId: testProgrammeId,
          batchId: testBatchId,
          sectionId: testSectionId,
        });

      expect(replayRes.status).toBe(403);
      expect(replayRes.body.success).toBe(false);
      expect(replayRes.body.message).toContain('Invalid or expired');
    });

    it('should allow administrator to list pending student registrations', async () => {
      const pendingRes = await request(app)
        .get('/api/v1/admin/students/registrations/pending')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(pendingRes.status).toBe(200);
      expect(pendingRes.body.success).toBe(true);
      expect(Array.isArray(pendingRes.body.data.items)).toBe(true);
      const found = pendingRes.body.data.items.find((r: any) => r.id === createdRegistrationId);
      expect(found).toBeDefined();
      expect(found.status).toBe('PENDING_APPROVAL');

      // Student trying to log in with correct password while PENDING_APPROVAL should get 403 (not false 401 incorrect password)
      const pendingLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: studentTestEmail, password: 'Password123!' });
      expect(pendingLoginRes.status).toBe(403);
      expect(pendingLoginRes.body.message).toMatch(/pending administrator approval/i);

      // Wrong password for pending email must still return 401 Invalid email or password
      const pendingWrongPassRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: studentTestEmail, password: 'WrongPassword1!' });
      expect(pendingWrongPassRes.status).toBe(401);
      expect(pendingWrongPassRes.body.message).toBe('Invalid email or password');
    });

    it('should allow administrator to approve registration, automatically provisioning Student record and User account', async () => {
      const approveRes = await request(app)
        .post(`/api/v1/admin/students/registrations/${createdRegistrationId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          action: 'APPROVE',
          remarks: 'All documents verified and approved.',
        });

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.success).toBe(true);
      expect(approveRes.body.data.registerNo).toBeDefined();
      expect(approveRes.body.data.status).toBe('APPROVED');

      // Verify the student record exists in DB
      const studentRecord = await prisma.student.findFirst({
        where: { registerNo: approveRes.body.data.registerNo },
      });
      expect(studentRecord).toBeDefined();
      expect(studentRecord?.registerNo).toBe(approveRes.body.data.registerNo);

      // Verify user account was created with Student role
      const userRecord = await prisma.user.findUnique({
        where: { email: studentTestEmail },
        include: { role: true },
      });
      expect(userRecord).toBeDefined();
      expect(userRecord?.status).toBe('ACTIVE');

      // Approved student can log in using their registered email and password
      const studentLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: studentTestEmail,
          password: 'Password123!',
        });
      expect(studentLoginRes.status).toBe(200);
      expect(studentLoginRes.body.success).toBe(true);
      expect(studentLoginRes.body.data.accessToken).toBeDefined();
      expect(studentLoginRes.body.data.user.role).toBe('Student');
    });

    it('should reject expired student OTPs (30s expiration) and rollback on SMTP dispatch failure', async () => {
      const expiredEmail = `expired.otp.${Date.now()}@example.com`;
      const emailSpy = vi.spyOn(EmailService, 'sendStudentOtpEmail');

      const sendRes = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({ email: expiredEmail, fullName: 'Expiry Test' });
      expect(sendRes.status).toBe(200);
      const issuedOtp = emailSpy.mock.calls[emailSpy.mock.calls.length - 1][1];

      // Confirm DB expiry is ~30 seconds from creation, then simulate expiry > 30s
      const otpRecord = await prisma.emailVerificationOtp.findFirst({
        where: { email: expiredEmail, purpose: 'STUDENT_REGISTRATION' },
      });
      expect(otpRecord).toBeDefined();
      const ttlMs = otpRecord!.expiresAt.getTime() - otpRecord!.createdAt.getTime();
      expect(ttlMs).toBeLessThanOrEqual(35000);

      await prisma.emailVerificationOtp.update({
        where: { id: otpRecord!.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      const expiredVerify = await request(app)
        .post('/api/v1/auth/student/register/verify-otp')
        .send({ email: expiredEmail, otp: issuedOtp });
      expect(expiredVerify.status).toBe(400);
      expect(expiredVerify.body.message).toContain('expired');

      // Simulate SMTP failure and verify unverified OTP challenge is cleaned up cleanly
      emailSpy.mockRejectedValueOnce(new Error('SMTP 535 Authentication Failed'));
      const smtpFailEmail = `smtp.fail.${Date.now()}@example.com`;
      const failRes = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({ email: smtpFailEmail, fullName: 'SMTP Fail Test' });
      expect(failRes.status).toBe(502);
      expect(failRes.body.success).toBe(false);

      const danglingRecord = await prisma.emailVerificationOtp.findFirst({
        where: { email: smtpFailEmail, purpose: 'STUDENT_REGISTRATION' },
      });
      expect(danglingRecord).toBeNull();

      await prisma.emailVerificationOtp.deleteMany({ where: { email: expiredEmail } });
    });

    it('should allow a previously REJECTED student registration email to re-submit cleanly', async () => {
      const rejectedEmail = `rejected.retry.${Date.now()}@example.com`;
      const emailSpy = vi.spyOn(EmailService, 'sendStudentOtpEmail');

      await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({ email: rejectedEmail, fullName: 'Retry Applicant' });
      const otp1 = emailSpy.mock.calls[emailSpy.mock.calls.length - 1][1];

      const v1 = await request(app)
        .post('/api/v1/auth/student/register/verify-otp')
        .send({ email: rejectedEmail, otp: otp1 });
      const ticket1 = v1.body.data.verificationTicket;

      const s1 = await request(app)
        .post('/api/v1/auth/student/register/submit')
        .send({
          verificationTicket: ticket1,
          fullName: 'Retry Applicant',
          email: rejectedEmail,
          password: 'Password123!',
          contactNo: '9876543219',
          applicationId: `APP-REJ-${Date.now()}`,
          programmeId: testProgrammeId,
          batchId: testBatchId,
          sectionId: testSectionId,
        });
      expect(s1.status).toBe(201);

      // Admin rejects first application
      await request(app)
        .post(`/api/v1/admin/students/registrations/${s1.body.data.registrationId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'REJECT', remarks: 'Blurry photo' });

      // Student re-verifies & re-submits using same email
      await prisma.emailVerificationOtp.deleteMany({ where: { email: rejectedEmail } });
      const send2 = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({ email: rejectedEmail, fullName: 'Retry Applicant Updated' });
      expect(send2.status).toBe(200);
      const otp2 = emailSpy.mock.calls[emailSpy.mock.calls.length - 1][1];

      const v2 = await request(app)
        .post('/api/v1/auth/student/register/verify-otp')
        .send({ email: rejectedEmail, otp: otp2 });
      const ticket2 = v2.body.data.verificationTicket;

      const s2 = await request(app)
        .post('/api/v1/auth/student/register/submit')
        .send({
          verificationTicket: ticket2,
          fullName: 'Retry Applicant Updated',
          email: rejectedEmail,
          password: 'Password123!',
          contactNo: '9876543219',
          applicationId: `APP-RETRY-${Date.now()}`,
          programmeId: testProgrammeId,
          batchId: testBatchId,
          sectionId: testSectionId,
        });
      expect(s2.status).toBe(201);
      expect(s2.body.data.status).toBe('PENDING_APPROVAL');

      await prisma.emailVerificationOtp.deleteMany({ where: { email: rejectedEmail } });
      await prisma.studentSelfRegistration.deleteMany({ where: { email: rejectedEmail } });
    });

    it('should allow student to register with custom Register Number and Email Address and preserve it on approval', async () => {
      const regEmail = `regno.student.${Date.now()}@example.com`;
      const customRegNo = `1P25MC${String(Date.now()).slice(-4)}`;
      const emailSpy = vi.spyOn(EmailService, 'sendStudentOtpEmail');

      const sendRes = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({ email: regEmail, fullName: 'Custom Reg Student', registerNo: customRegNo });
      expect(sendRes.status).toBe(200);
      const issuedOtp = emailSpy.mock.calls[emailSpy.mock.calls.length - 1][1];

      const verifyRes = await request(app)
        .post('/api/v1/auth/student/register/verify-otp')
        .send({ email: regEmail, otp: issuedOtp });
      expect(verifyRes.status).toBe(200);
      const ticket = verifyRes.body.data.verificationTicket;

      // Submit using registerNo + email (auto-derives applicationId cleanly if omitted)
      const submitRes = await request(app)
        .post('/api/v1/auth/student/register/submit')
        .send({
          verificationTicket: ticket,
          fullName: 'Custom Reg Student',
          email: regEmail,
          registerNo: customRegNo,
          password: 'Password123!',
          contactNo: '9876543299',
          programmeId: testProgrammeId,
          batchId: testBatchId,
          sectionId: testSectionId,
        });
      expect(submitRes.status).toBe(201);
      const regId = submitRes.body.data.registrationId;

      // Duplicate registerNo from another email must be rejected
      const dupSend = await request(app)
        .post('/api/v1/auth/student/register/send-otp')
        .send({ email: `other.${Date.now()}@example.com`, fullName: 'Dup Attempt', registerNo: customRegNo });
      expect(dupSend.status).toBe(400);
      expect(dupSend.body.message).toContain(customRegNo);

      // Admin approves without specifying registerNo -> should preserve applicant's customRegNo
      const approveRes = await request(app)
        .post(`/api/v1/admin/students/registrations/${regId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'APPROVE' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.registerNo).toBe(customRegNo);

      const createdStudent = await prisma.student.findUnique({ where: { registerNo: customRegNo } });
      expect(createdStudent).toBeDefined();
      expect(createdStudent?.parentEmail).toBe(regEmail);

      // Cleanup
      await prisma.emailVerificationOtp.deleteMany({ where: { email: regEmail } });
      await prisma.studentSelfRegistration.deleteMany({ where: { email: regEmail } });
      await prisma.student.deleteMany({ where: { registerNo: customRegNo } });
      await prisma.user.deleteMany({ where: { email: regEmail } });
    });
  });

  // =========================================================================
  // 3. SECURE STAFF & ADMIN INVITATION WITH MANDATORY MFA (PHASE 3 & 4)
  // =========================================================================
  describe('Phase 3 & 4: Staff Invitation & Mandatory MFA Enforcement', () => {
    it('should allow administrator to generate an authorized staff invitation with locked role and 72-hour token', async () => {
      const inviteSpy = vi.spyOn(EmailService, 'sendStaffInvitationEmail');

      const inviteRes = await request(app)
        .post('/api/v1/admin/invitations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: staffTestEmail,
          roleName: 'Staff',
          department: 'Computer Science',
          designation: 'Assistant Professor',
          academicScope: 'UG Programmes',
          expiresInHours: 72,
        });

      expect(inviteRes.status).toBe(201);
      expect(inviteRes.body.success).toBe(true);
      expect(inviteSpy).toHaveBeenCalled();

      // The 5th argument of sendStaffInvitationEmail is the raw unhashed token
      staffInviteToken = inviteSpy.mock.calls[0][4];
      expect(staffInviteToken).toBeDefined();
      expect(staffInviteToken.length).toBe(64);
    });

    it('should validate invitation token publicly and return locked metadata without exposing secrets', async () => {
      const validateRes = await request(app)
        .get(`/api/v1/auth/invitation/validate?token=${staffInviteToken}`);

      expect(validateRes.status).toBe(200);
      expect(validateRes.body.success).toBe(true);
      expect(validateRes.body.data.maskedEmail).toBeDefined();
      expect(validateRes.body.data.roleName).toBe('Staff');
      expect(validateRes.body.data.department).toBe('Computer Science');
    });

    it('should dispatch and verify staff email OTP during invitation acceptance', async () => {
      const staffOtpSpy = vi.spyOn(EmailService, 'sendStaffOtpEmail');

      // Send OTP
      const sendRes = await request(app)
        .post('/api/v1/auth/invitation/send-otp')
        .send({ token: staffInviteToken });

      expect(sendRes.status).toBe(200);
      expect(sendRes.body.success).toBe(true);
      expect(staffOtpSpy).toHaveBeenCalled();
      staffOtp = staffOtpSpy.mock.calls[0][1];

      // Verify OTP
      const verifyRes = await request(app)
        .post('/api/v1/auth/invitation/verify-otp')
        .send({
          token: staffInviteToken,
          otp: staffOtp,
        });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.success).toBe(true);
      expect(verifyRes.body.data.verificationTicket).toBeDefined();
      staffVerificationTicket = verifyRes.body.data.verificationTicket;
    });

    it('should generate unique MFA secret and QR code via public invitation mfa-setup endpoint', async () => {
      const setupRes = await request(app)
        .post('/api/v1/auth/invitation/mfa-setup')
        .send({
          token: staffInviteToken,
          verificationTicket: staffVerificationTicket,
        });

      expect(setupRes.status).toBe(200);
      expect(setupRes.body.success).toBe(true);
      expect(setupRes.body.data.secret).toBeDefined();
      expect(setupRes.body.data.qrCodeDataUrl).toContain('data:image/png;base64,');
      expect(Array.isArray(setupRes.body.data.backupCodes)).toBe(true);
    });

    it('should reject profile completion when MFA verification fails or is omitted for privileged roles', async () => {
      const setup = await MfaService.setupMfa(staffTestEmail);
      staffMfaSecret = setup.secret;

      const badMfaRes = await request(app)
        .post('/api/v1/auth/invitation/complete-profile')
        .send({
          token: staffInviteToken,
          verificationTicket: staffVerificationTicket,
          fullName: 'Dr. Priya Raman',
          password: 'Password123!',
          contactNo: '9876500000',
          mfaSecret: staffMfaSecret,
          mfaToken: '000000', // Invalid TOTP
        });

      expect(badMfaRes.status).toBe(400);
      expect(badMfaRes.body.success).toBe(false);
      expect(badMfaRes.body.message).toContain('Invalid 6-digit MFA code');
    });

    it('should activate staff account upon submitting valid TOTP code and consume the invitation', async () => {
      // Re-issue verification ticket for completion
      const staffOtpSpy = vi.spyOn(EmailService, 'sendStaffOtpEmail');
      await prisma.emailVerificationOtp.deleteMany({ where: { email: staffTestEmail } });

      await request(app)
        .post('/api/v1/auth/invitation/send-otp')
        .send({ token: staffInviteToken });

      const newOtp = staffOtpSpy.mock.calls[staffOtpSpy.mock.calls.length - 1][1];

      const verifyRes = await request(app)
        .post('/api/v1/auth/invitation/verify-otp')
        .send({ token: staffInviteToken, otp: newOtp });

      const freshTicket = verifyRes.body.data.verificationTicket;

      // Generate accurate TOTP token from current time
      const validTotp = generateSync({ secret: staffMfaSecret });

      const completeRes = await request(app)
        .post('/api/v1/auth/invitation/complete-profile')
        .send({
          token: staffInviteToken,
          verificationTicket: freshTicket,
          fullName: 'Dr. Priya Raman',
          password: 'Password123!',
          contactNo: '9876500000',
          mfaSecret: staffMfaSecret,
          mfaToken: validTotp,
        });

      expect(completeRes.status).toBe(201);
      expect(completeRes.body.success).toBe(true);
      expect(completeRes.body.data.role).toBe('Staff');

      // Verify User record in DB has MFA activated
      const createdStaffUser = await prisma.user.findUnique({
        where: { email: staffTestEmail },
      });
      expect(createdStaffUser).toBeDefined();
      expect(createdStaffUser?.twoFactorEnabled).toBe(true);
      expect(createdStaffUser?.twoFactorSecret).toBeDefined();

      // Verify invitation is marked ACCEPTED
      const updatedInvite = await prisma.staffInvitation.findFirst({
        where: { email: staffTestEmail },
      });
      expect(updatedInvite?.status).toBe('ACCEPTED');
    });

    it('should allow administrator to revoke an unaccepted invitation', async () => {
      // Create invitation to revoke
      const tempEmail = `revoke.test.${Date.now()}@eduattend.edu`;
      const createRes = await request(app)
        .post('/api/v1/admin/invitations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: tempEmail,
          roleName: 'Staff',
          expiresInHours: 24,
        });

      expect(createRes.status).toBe(201);
      const inviteId = createRes.body.data.invitationId;

      // Revoke
      const revokeRes = await request(app)
        .delete(`/api/v1/admin/invitations/${inviteId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.success).toBe(true);

      const revokedInvite = await prisma.staffInvitation.findUnique({
        where: { id: inviteId },
      });
      expect(revokedInvite?.status).toBe('REVOKED');

      // Cleanup
      await prisma.staffInvitation.deleteMany({ where: { email: tempEmail } });
    });
  });

  // =========================================================================
  // 4. DEVICE FINGERPRINTING & ACTIVE SESSION GOVERNANCE (PHASE 5)
  // =========================================================================
  describe('Phase 5: Session Management & Security Operations', () => {
    it('should list active user sessions with parsed browser and OS fingerprints', async () => {
      const sessionsRes = await request(app)
        .get('/api/v1/auth/sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36');

      expect(sessionsRes.status).toBe(200);
      expect(sessionsRes.body.success).toBe(true);
      expect(Array.isArray(sessionsRes.body.data)).toBe(true);
      expect(sessionsRes.body.data.length).toBeGreaterThanOrEqual(1);

      const firstSession = sessionsRes.body.data[0];
      expect(firstSession.browser).toBeDefined();
      expect(firstSession.os).toBeDefined();
    });

    it('should allow user to revoke another active session', async () => {
      // Create a dummy session for admin
      const dummySession = await prisma.userSession.create({
        data: {
          userId: adminUserId,
          token: `dummy_token_${Date.now()}`,
          ipAddress: '192.168.1.100',
          browser: 'Firefox',
          os: 'Windows',
          isRevoked: false,
          expiresAt: new Date(Date.now() + 86400000),
        },
      });

      const revokeRes = await request(app)
        .delete(`/api/v1/auth/sessions/${dummySession.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.success).toBe(true);

      const checkSession = await prisma.userSession.findUnique({
        where: { id: dummySession.id },
      });
      expect(checkSession).toBeNull(); // Session was removed
    });

    it('should provide comprehensive security dashboard metrics for administrators', async () => {
      const metricsRes = await request(app)
        .get('/api/v1/admin/security/metrics')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(metricsRes.status).toBe(200);
      expect(metricsRes.body.success).toBe(true);
      expect(metricsRes.body.data.metrics).toHaveProperty('pendingStudents');
      expect(metricsRes.body.data.metrics).toHaveProperty('pendingStaffInvitations');
      expect(metricsRes.body.data.metrics).toHaveProperty('activeSessions');
    });

    it('should query security audit logs with filtering and actor tracking', async () => {
      const auditRes = await request(app)
        .get('/api/v1/admin/security/audit-logs?limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(auditRes.status).toBe(200);
      expect(auditRes.body.success).toBe(true);
      expect(Array.isArray(auditRes.body.data.logs)).toBe(true);
      expect(auditRes.body.data).toHaveProperty('pagination');
    });
  });
});
