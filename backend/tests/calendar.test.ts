import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 3: Calendar Module Integration Tests', () => {
  let adminToken = '';
  let semesterId = '';

  beforeAll(async () => {
    await prisma.$connect();
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@eduattend.edu', password: 'Password123!' });
    adminToken = loginRes.body.data.accessToken;

    const sem = await prisma.semester.findFirst();
    semesterId = sem!.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Holidays & Non-Working Days', () => {
    it('should list existing holidays', async () => {
      const res = await request(app)
        .get('/api/v1/calendar/holidays')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('should create holiday and auto-map to non-working days', async () => {
      const testDate = '2024-11-15T00:00:00.000Z';
      await prisma.holiday.deleteMany({ where: { date: new Date(testDate) } });
      await prisma.nonWorkingDay.deleteMany({ where: { date: new Date(testDate) } });

      const res = await request(app)
        .post('/api/v1/calendar/holidays')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Founder Day Holiday',
          date: testDate,
          description: 'Annual institutional celebration',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      // Verify non-working day was auto created
      const nwd = await prisma.nonWorkingDay.findUnique({
        where: { date: new Date(testDate) },
      });
      expect(nwd).toBeDefined();
      expect(nwd?.reason).toBe('Founder Day Holiday');
    });
  });

  describe('Calendar Levels & Hour Mappings', () => {
    it('should list calendar levels and configured hours', async () => {
      const res = await request(app)
        .get('/api/v1/calendar/levels')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      const level = res.body.data[0];
      expect(level.hourMappings.length).toBe(6);
      expect(level.hourMappings[0].sessionType).toBe('FN');
      expect(level.hourMappings[4].sessionType).toBe('AN');
    });
  });

  describe('Activities & Sub-Activities', () => {
    it('should create activity and linked sub-activity', async () => {
      const actRes = await request(app)
        .post('/api/v1/calendar/activities')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Symposium & Cultural' });

      expect(actRes.status).toBe(201);
      const activityId = actRes.body.data.id;

      const subRes = await request(app)
        .post('/api/v1/calendar/sub-activities')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          activityId,
          name: 'Coding Hackathon 2024',
        });

      expect(subRes.status).toBe(201);
      expect(subRes.body.data.name).toBe('Coding Hackathon 2024');
    });

    it('should split working days by activity and configure course calendar level', async () => {
      const activity = await prisma.activity.findFirst();
      const programme = await prisma.programme.findFirst();
      const level = await prisma.calendarLevel.findFirst();
      expect(activity).toBeDefined();
      expect(programme).toBeDefined();
      expect(level).toBeDefined();

      const splitRes = await request(app)
        .post('/api/v1/calendar/working-day-splits')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          date: '2026-10-15',
          activityId: activity!.id,
          description: 'Forenoon Lecture + Afternoon Workshop',
        });
      expect(splitRes.status).toBe(201);
      expect(splitRes.body.data.activity.name).toBe(activity!.name);

      const listSplitsRes = await request(app)
        .get('/api/v1/calendar/working-day-splits')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listSplitsRes.status).toBe(200);
      expect(listSplitsRes.body.data.length).toBeGreaterThan(0);

      const cfgRes = await request(app)
        .post('/api/v1/calendar/course-configs')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          programmeId: programme!.id,
          calendarLevelId: level!.id,
        });
      expect([200, 201]).toContain(cfgRes.status);
      expect(cfgRes.body.data.calendarLevelId).toBe(level!.id);

      const listCfgRes = await request(app)
        .get('/api/v1/calendar/course-configs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listCfgRes.status).toBe(200);
      expect(listCfgRes.body.data.some((c: any) => c.programmeId === programme!.id)).toBe(true);
    });
  });

  describe('Day Order Generator & Date Lookup', () => {
    it('should generate Day Orders across semester schedule skipping non-working days', async () => {
      const res = await request(app)
        .post('/api/v1/calendar/generate-day-orders')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          semesterId,
          totalDayOrders: 6,
          workingDaysPerWeek: 5,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.allocatedWorkingDays).toBeGreaterThan(50);
    }, 30000);

    it('should return isWorkingDay: false and reason for a holiday date', async () => {
      // 2024-10-02 is Gandhi Jayanti
      const res = await request(app)
        .get('/api/v1/calendar/day-order?date=2024-10-02')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.isWorkingDay).toBe(false);
      expect(res.body.data.dayOrder).toBeNull();
      expect(res.body.data.reason).toBeDefined();
    });

    it('should return isWorkingDay: true and dayOrder for a valid scheduled weekday', async () => {
      // Find a working allocation in DB for this semester
      const workingAlloc = await prisma.dayOrderAllocation.findFirst({
        where: { semesterId, isWorking: true },
      });
      expect(workingAlloc).toBeDefined();

      const dateStr = workingAlloc!.date.toISOString().split('T')[0];
      const res = await request(app)
        .get(`/api/v1/calendar/day-order?date=${dateStr}&semesterId=${semesterId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.isWorkingDay).toBe(true);
      expect(res.body.data.dayOrder).toBe(workingAlloc!.dayOrder);
    });
  });
});
