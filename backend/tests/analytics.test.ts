import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 10: Smart Analytics, At-Risk & Student 360 Integration Tests', () => {
  let adminToken: string;
  let principalToken: string;
  let staffToken: string;
  let sampleStudentId: string;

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

    // 4. Fetch first active student
    const student = await prisma.student.findFirst({
      where: { status: 'ACTIVE' },
    });
    sampleStudentId = student!.id;
  });

  describe('1. Feature Settings Management', () => {
    it('should list all system feature settings', async () => {
      const res = await request(app)
        .get('/api/v1/settings/features')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(5);
      const analyticsSetting = res.body.data.find((f: any) => f.key === 'SMART_ANALYTICS');
      expect(analyticsSetting).toBeDefined();
      expect(analyticsSetting.isEnabled).toBe(true);
    });

    it('should update feature setting configuration and state', async () => {
      const res = await request(app)
        .put('/api/v1/settings/features/AT_RISK_WARNING')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          isEnabled: true,
          configJson: JSON.stringify({ threshold: 80, dropRatePercent: 12 }),
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.key).toBe('AT_RISK_WARNING');
      expect(JSON.parse(res.body.data.configJson).threshold).toBe(80);
    });
  });

  describe('2. Principal & Admin Smart Analytics Dashboard', () => {
    it('should return live institution KPI metrics', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/kpis')
        .set('Authorization', `Bearer ${principalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('overallPercentage');
      expect(res.body.data).toHaveProperty('markedHoursToday');
      expect(res.body.data).toHaveProperty('pendingHoursToday');
      expect(res.body.data).toHaveProperty('totalActiveStudents');
    });

    it('should return 30-day attendance trend points', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/trend?days=30')
        .set('Authorization', `Bearer ${principalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0]).toHaveProperty('percentage');
      expect(res.body.data[0]).toHaveProperty('date');
    });

    it('should return heatmap and programme comparison data', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/heatmap')
        .set('Authorization', `Bearer ${principalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('programmes');
      expect(res.body.data).toHaveProperty('heatmap');
      expect(res.body.data).toHaveProperty('topSections');
      expect(res.body.data).toHaveProperty('bottomSections');
      expect(res.body.data.programmes.length).toBeGreaterThan(0);
    });

    it('should generate natural language summary insights', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/insights')
        .set('Authorization', `Bearer ${principalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.insights)).toBe(true);
      expect(res.body.data.insights.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('3. At-Risk Student Early Warning & Attendance Calculator', () => {
    it('should identify students below configurable attendance threshold', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/at-risk?threshold=75')
        .set('Authorization', `Bearer ${principalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('threshold', 75);
      expect(Array.isArray(res.body.data.students)).toBe(true);
      if (res.body.data.students.length > 0) {
        const student = res.body.data.students[0];
        expect(student).toHaveProperty('riskLevel');
        expect(['HIGH', 'MEDIUM', 'LOW']).toContain(student.riskLevel);
        expect(student).toHaveProperty('reason');
      }
    });

    it('should calculate attendance advice and simulation ("Can I take leave?")', async () => {
      const res = await request(app)
        .get(`/api/v1/analytics/calculator?studentId=${sampleStudentId}&targetThreshold=75&simulatedLeaveHours=4`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('currentPercentage');
      expect(res.body.data).toHaveProperty('hoursCanBeMissed');
      expect(res.body.data).toHaveProperty('hoursNeeded');
      expect(res.body.data).toHaveProperty('adviceText');
    });
  });

  describe('4. Student Profile 360 & Attendance Certificate', () => {
    it('should return complete Student Profile 360 with metrics and timeline', async () => {
      const res = await request(app)
        .get(`/api/v1/analytics/student-360/${sampleStudentId}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.student.id).toBe(sampleStudentId);
      expect(res.body.data.metrics).toHaveProperty('attendancePercentage');
      expect(res.body.data.metrics).toHaveProperty('eligibilityStatus');
      expect(Array.isArray(res.body.data.monthlyBreakdown)).toBe(true);
      expect(Array.isArray(res.body.data.timeline)).toBe(true);
    });

    it('should generate and stream official PDF Attendance Certificate', async () => {
      const res = await request(app)
        .get(`/api/v1/analytics/student-360/${sampleStudentId}/certificate`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toBe('application/pdf');
      expect(res.header['content-disposition']).toContain('Attendance_Certificate');
      expect(res.body).toBeDefined();
    });
  });
});
