import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/index';
import { prisma } from '../src/prisma';

describe('Phase 1: Auth & RBAC Integration Tests', () => {
  let adminToken = '';
  let staffToken = '';

  beforeAll(async () => {
    // Ensure DB connection is active
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/v1/auth/login', () => {
    it('should successfully log in Admin with valid credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'admin@eduattend.edu',
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('Admin');
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
      adminToken = res.body.data.accessToken;
    });

    it('should successfully log in Staff with valid credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'staff1@eduattend.edu',
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('Staff');
      expect(res.body.data.user.permissions.ATTENDANCE.canCreate).toBe(true);
      staffToken = res.body.data.accessToken;
    });

    it('should reject invalid password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'admin@eduattend.edu',
          password: 'WrongPassword!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('should return active user profile with allowed menus', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe('admin@eduattend.edu');
      expect(res.body.data.allowedMenus.length).toBeGreaterThan(0);
    });

    it('should reject requests without token', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/auth/forgot-password & reset-password', () => {
    it('should generate reset token for valid user', async () => {
      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'staff2@eduattend.edu' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const tokenRecord = await prisma.passwordResetToken.findFirst({
        where: { user: { email: 'staff2@eduattend.edu' } },
      });
      expect(tokenRecord).toBeDefined();

      // Test reset password with the raw token returned in test mode
      const rawToken = res.body.data?.resetToken;
      expect(rawToken).toBeDefined();

      const resetRes = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({
          token: rawToken,
          newPassword: 'NewPassword123!',
        });

      expect(resetRes.status).toBe(200);
      expect(resetRes.body.success).toBe(true);

      // Verify login with new password
      const newLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'staff2@eduattend.edu',
          password: 'NewPassword123!',
        });
      expect(newLoginRes.status).toBe(200);
    });
  });

  describe('RBAC Middleware & Routes', () => {
    it('Admin should be able to list modules', async () => {
      const res = await request(app)
        .get('/api/v1/rbac/modules')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('Staff should be blocked from managing user rights if no USER_RIGHTS right', async () => {
      const res = await request(app)
        .get('/api/v1/rbac/users')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });
});
