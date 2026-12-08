import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';
import NotificationService from '../src/services/notification.service';

describe('Phase 11: Notifications & Scheduled Reports Integration Tests', () => {
  let adminToken: string;
  let staffToken: string;
  let adminUserId: string;
  let testScheduleId: string;
  let testLogId: string;

  beforeAll(async () => {
    // 1. Authenticate Admin
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@eduattend.edu',
      password: 'Password123!',
    });
    adminToken = adminRes.body.data.accessToken;
    adminUserId = adminRes.body.data.user.id;

    // 2. Authenticate Staff
    const staffRes = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    staffToken = staffRes.body.data.accessToken;

    // Seed test notification template if not exists
    await prisma.notificationTemplate.upsert({
      where: { code: 'ABSENCE_ALERT' },
      update: {},
      create: {
        code: 'ABSENCE_ALERT',
        name: 'Daily Student Absence Alert',
        subject: 'Attendance Notice: {studentName} Absent on {date}',
        bodyText: 'Dear Parent, your ward {studentName} ({registerNo}) was marked absent for Hour {hour} on {date}.',
        channels: 'EMAIL,SMS',
      },
    });
  });

  afterAll(async () => {
    if (testScheduleId) {
      await prisma.scheduledReport.deleteMany({ where: { id: testScheduleId } });
    }
  });

  describe('1. In-App Notifications & User Inbox', () => {
    it('should create an in-app notification and return it in user inbox', async () => {
      await NotificationService.createInAppNotification(
        adminUserId,
        'Attendance Marking Reminder',
        'Hour 3 attendance is pending for BCA Section A.',
        'WARNING',
        '/attendance'
      );

      const res = await request(app)
        .get('/api/v1/notifications/inbox')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.unreadCount).toBeGreaterThanOrEqual(1);
      expect(res.body.data.notifications.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.notifications[0].title).toBe('Attendance Marking Reminder');
    });

    it('should mark an in-app notification as read', async () => {
      const inboxRes = await request(app)
        .get('/api/v1/notifications/inbox')
        .set('Authorization', `Bearer ${adminToken}`);

      const notifId = inboxRes.body.data.notifications[0].id;

      const markRes = await request(app)
        .patch(`/api/v1/notifications/inbox/${notifId}/read`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(markRes.status).toBe(200);
      expect(markRes.body.success).toBe(true);
    });

    it('should mark all in-app notifications as read', async () => {
      const markAllRes = await request(app)
        .patch('/api/v1/notifications/inbox/all/read')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(markAllRes.status).toBe(200);
      expect(markAllRes.body.success).toBe(true);
    });
  });

  describe('2. Notification Templates & Delivery Logs', () => {
    it('should list and update message templates with dynamic placeholders', async () => {
      const listRes = await request(app)
        .get('/api/v1/notifications/templates')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
      expect(listRes.body.data.length).toBeGreaterThan(0);

      const updateRes = await request(app)
        .put('/api/v1/notifications/templates/ABSENCE_ALERT')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          subject: 'URGENT: Attendance Notice for {studentName}',
          bodyText: 'Ward {studentName} marked absent for Hour {hour} on {date}. Contact institution office.',
          channels: 'EMAIL,SMS',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.success).toBe(true);
      expect(updateRes.body.data.subject).toContain('URGENT');
    });

    it('should dispatch notification, hydrate variables, and record in delivery log', async () => {
      const dispatchResult = await NotificationService.dispatch({
        recipient: 'guardian.test@example.com',
        channel: 'EMAIL',
        templateCode: 'ABSENCE_ALERT',
        variables: {
          studentName: 'Aarav Sundaram',
          registerNo: 'BCA-2024-A-0001',
          hour: 2,
          date: '2026-10-15',
        },
      });

      expect(dispatchResult.success).toBe(true);
      testLogId = dispatchResult.logId;

      const logRes = await request(app)
        .get('/api/v1/notifications/logs')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(logRes.status).toBe(200);
      expect(logRes.body.success).toBe(true);
      expect(logRes.body.data.length).toBeGreaterThan(0);
      const foundLog = logRes.body.data.find((l: any) => l.id === testLogId);
      expect(foundLog).toBeDefined();
      expect(foundLog.content).toContain('Aarav Sundaram');
      expect(foundLog.content).toContain('Hour 2');
    });

    it('should allow retrying a logged notification', async () => {
      const retryRes = await request(app)
        .post(`/api/v1/notifications/logs/${testLogId}/retry`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(retryRes.status).toBe(200);
      expect(retryRes.body.success).toBe(true);
    });
  });

  describe('3. Scheduled Reports & Cron Execution', () => {
    it('should configure a new automated scheduled report job', async () => {
      const createRes = await request(app)
        .post('/api/v1/scheduler')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Daily Attendance Summary to Principal',
          reportType: 'DAILY',
          cronExpr: '0 18 * * 1-5', // Mon-Fri at 6 PM
          recipients: 'principal@eduattend.edu, hod.cs@eduattend.edu',
          format: 'PDF',
          filtersJson: JSON.stringify({ programmeCode: 'BCA' }),
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      expect(createRes.body.data.name).toBe('Daily Attendance Summary to Principal');
      testScheduleId = createRes.body.data.id;
    });

    it('should list all scheduled report jobs', async () => {
      const listRes = await request(app)
        .get('/api/v1/scheduler')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
      expect(listRes.body.data.length).toBeGreaterThan(0);
    });

    it('should trigger immediate execution of scheduled report job', async () => {
      const runRes = await request(app)
        .post(`/api/v1/scheduler/${testScheduleId}/run-now`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(runRes.status).toBe(200);
      expect(runRes.body.success).toBe(true);
      expect(runRes.body.data.lastRunAt).toBeDefined();
    });

    it('should delete scheduled report job', async () => {
      const deleteRes = await request(app)
        .delete(`/api/v1/scheduler/${testScheduleId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);
      testScheduleId = '';
    });
  });
});
