import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 6: ML/OD and Long Absent Integration Tests', () => {
  let staffToken = '';
  let studentId = '';
  let studentRegNo = '';

  beforeAll(async () => {
    // Login as Staff
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'staff1@eduattend.edu',
      password: 'Password123!',
    });
    staffToken = loginRes.body.data.accessToken;

    // Pick first active student
    const student = await prisma.student.findFirst({
      where: { status: 'ACTIVE' },
    });
    expect(student).toBeDefined();
    studentId = student!.id;
    studentRegNo = student!.registerNo;
  });

  describe('Student Search for Leaves', () => {
    it('should search student by Register Number', async () => {
      const res = await request(app)
        .get('/api/v1/leaves/search-student')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({ query: studentRegNo });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].id).toBe(studentId);
    });

    it('should reject empty search query', async () => {
      const res = await request(app)
        .get('/api/v1/leaves/search-student')
        .set('Authorization', `Bearer ${staffToken}`)
        .query({ query: '' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('ML / OD Business Rules & Session Validations', () => {
    it('should reject leave of 2+ days if session is not FULL', async () => {
      const res = await request(app)
        .post('/api/v1/leaves/mlod')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId,
          type: 'ML',
          noOfDays: 2.0,
          fromDate: '2026-10-10',
          toDate: '2026-10-12',
          session: 'FN', // Invalid: 2 days must be FULL
          reason: 'Medical treatment',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Session must be FULL only');
    });

    it('should reject half-day (0.5) leave if session is FULL', async () => {
      const res = await request(app)
        .post('/api/v1/leaves/mlod')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId,
          type: 'OD',
          noOfDays: 0.5,
          fromDate: '2026-10-10',
          toDate: '2026-10-10',
          session: 'FULL', // Invalid: 0.5 days must be FN or AN
          reason: 'Seminar attendance',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Session must be FN or AN');
    });

    it('should successfully record half-day OD leave with FN session', async () => {
      const res = await request(app)
        .post('/api/v1/leaves/mlod')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId,
          type: 'OD',
          noOfDays: 0.5,
          fromDate: '2026-10-10',
          toDate: '2026-10-10',
          session: 'FN',
          reason: 'Sports meet forenoon',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.session).toBe('FN');
      expect(res.body.data.type).toBe('OD');
    });

    it('should successfully record 3-day ML leave with FULL session', async () => {
      const res = await request(app)
        .post('/api/v1/leaves/mlod')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId,
          type: 'ML',
          noOfDays: 3.0,
          fromDate: '2026-10-05',
          toDate: '2026-10-08',
          session: 'FULL',
          reason: 'Viral fever hospitalization',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.session).toBe('FULL');
      expect(res.body.data.noOfDays).toBe(3.0);
    });

    it('should fetch all ML/OD history for the student', async () => {
      const res = await request(app)
        .get(`/api/v1/leaves/mlod/student/${studentId}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Long Absent Entry', () => {
    it('should mark student as Long Absent and update status', async () => {
      const res = await request(app)
        .post('/api/v1/leaves/long-absent')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          studentId,
          date: '2026-10-14',
          remark: 'Absent continuously for 15 working days without intimation',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.student.status).toBe('LONG_ABSENT');
      expect(res.body.data.longAbsent.remark).toContain('15 working days');

      // Verify in DB
      const updatedInDB = await prisma.student.findUnique({
        where: { id: studentId },
      });
      expect(updatedInDB?.status).toBe('LONG_ABSENT');
    });

    it('should fetch Long Absent records for the student', async () => {
      const res = await request(app)
        .get(`/api/v1/leaves/long-absent/student/${studentId}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });
  });
});
