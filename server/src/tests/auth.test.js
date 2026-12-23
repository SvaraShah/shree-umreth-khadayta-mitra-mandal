import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../config/env.js';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { hashToken } from '../utils/crypto.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

describe('Milestone 3.1 Authentication, Session Rotation, CSRF & Rate Limits', () => {
  let app;
  let roles;

  beforeAll(async () => {
    await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    roles = await resetTestDatabase();
    app = createIsolatedApp();
  });

  it('logs in an active admin, issues JWT + HttpOnly refresh cookie, and never exposes passwordHash', async () => {
    await createTestAdmin({
      fullName: 'Super Admin One',
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'ValidPassword!123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTypeOf('string');
    expect(res.body.data.admin.email).toBe('super@mandal.test');
    expect(res.body.data.admin.passwordHash).toBeUndefined();
    expect(res.body.data.admin.role.name).toBe(SYSTEM_ROLES.SUPER_ADMIN);

    const setCookieHeader = res.headers['set-cookie'] || [];
    expect(setCookieHeader.some((c) => c.startsWith('refreshToken='))).toBe(true);
    expect(setCookieHeader[0]).toContain('HttpOnly');
    expect(setCookieHeader[0]).toContain('Path=/api/auth');

    const storedTokens = await RefreshToken.find({});
    expect(storedTokens).toHaveLength(1);
    expect(storedTokens[0].tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejects invalid credentials and records failed login without leaking password', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'WrongPassword!123' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);

    const failedLog = await ActivityLog.findOne({ action: 'auth.login.failed' });
    expect(failedLog).not.toBeNull();
    expect(JSON.stringify(failedLog.toObject())).not.toContain('WrongPassword!123');
  });

  it('rejects login and protected endpoints for deactivated admins', async () => {
    const admin = await createTestAdmin({
      email: 'inactive@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      isActive: true,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@mandal.test', password: 'ValidPassword!123' });

    expect(loginRes.status).toBe(200);
    const accessToken = loginRes.body.data.accessToken;

    await Admin.findByIdAndUpdate(admin._id, { isActive: false });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(403);

    const inactiveLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inactive@mandal.test', password: 'ValidPassword!123' });
    expect(inactiveLoginRes.status).toBe(403);
  });

  it('rejects missing, invalid, expired, and stale-tokenVersion access tokens', async () => {
    const admin = await createTestAdmin({
      email: 'content@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const noAuth = await request(app).get('/api/auth/me');
    expect(noAuth.status).toBe(401);

    const invalidAuth = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-jwt');
    expect(invalidAuth.status).toBe(401);

    const expiredJwt = jwt.sign(
      { sub: admin._id.toString(), tv: admin.tokenVersion },
      env.jwtAccessSecret,
      { expiresIn: -10 }
    );
    const expiredAuth = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredJwt}`);
    expect(expiredAuth.status).toBe(401);

    const staleJwt = jwt.sign(
      { sub: admin._id.toString(), tv: admin.tokenVersion + 1 },
      env.jwtAccessSecret,
      { expiresIn: '15m' }
    );
    const staleAuth = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${staleJwt}`);
    expect(staleAuth.status).toBe(401);
  });

  it('rotates opaque refresh tokens atomically and detects reuse to revoke the whole family', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'ValidPassword!123' });

    const originalCookie = loginRes.headers['set-cookie'][0];

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', originalCookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTypeOf('string');
    const rotatedCookie = refreshRes.headers['set-cookie'][0];
    expect(rotatedCookie).not.toBe(originalCookie);

    // Replay the already-rotated original cookie -> must reject AND revoke rotatedCookie's family!
    const replayRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', originalCookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');

    expect(replayRes.status).toBe(401);

    const reuseLog = await ActivityLog.findOne({
      action: 'auth.refresh.reuse_detected',
    });
    expect(reuseLog).not.toBeNull();

    // The legitimate rotatedCookie in the compromised family must now also be rejected!
    const followUpRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', rotatedCookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');

    expect(followUpRes.status).toBe(401);

    // Every token in the compromised family must be revoked in the database.
    const activeInFamily = await RefreshToken.countDocuments({
      familyId: reuseLog.metadata.familyId,
      revokedAt: null,
    });
    expect(activeInFamily).toBe(0);
  });

  it('handles concurrent refresh attempts safely so at most one succeeds', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'ValidPassword!123' });
    const cookie = loginRes.headers['set-cookie'][0];

    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('Origin', 'http://localhost:5173'),
      request(app)
        .post('/api/auth/refresh')
        .set('Cookie', cookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('Origin', 'http://localhost:5173'),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 401]);
  });

  it('rejects expired refresh tokens explicitly even before any cleanup occurs', async () => {
    const admin = await createTestAdmin({
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const expiredRawToken = 'expired-opaque-token-value-1234567890';
    await RefreshToken.create({
      admin: admin._id,
      tokenHash: hashToken(expiredRawToken),
      familyId: 'family-expired-test',
      expiresAt: new Date(Date.now() - 60 * 1000),
    });

    const res = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`refreshToken=${expiredRawToken}`])
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(401);
  });

  it('enforces CSRF protection on cookie-authenticated endpoints (/refresh and /logout)', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'ValidPassword!123' });
    const cookie = loginRes.headers['set-cookie'][0];

    const missingHeaderRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('Origin', 'http://localhost:5173');
    expect(missingHeaderRefresh.status).toBe(403);

    const badOriginRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'https://evil.example.com');
    expect(badOriginRefresh.status).toBe(403);

    const missingHeaderLogout = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookie);
    expect(missingHeaderLogout.status).toBe(403);
  });

  it('revokes refresh token on logout and prevents subsequent refresh', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'ValidPassword!123' });
    const cookie = loginRes.headers['set-cookie'][0];

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');

    expect(logoutRes.status).toBe(200);

    const afterLogoutRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');
    expect(afterLogoutRefresh.status).toBe(401);

    const logoutLog = await ActivityLog.findOne({ action: 'auth.logout' });
    expect(logoutLog).not.toBeNull();
  });

  it('changes password, increments tokenVersion, and invalidates active access and refresh tokens', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'ValidPassword!123' });

    const accessToken = loginRes.body.data.accessToken;
    const cookie = loginRes.headers['set-cookie'][0];

    const wrongChange = await request(app)
      .patch('/api/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'WrongPassword!123',
        newPassword: 'NewStrongPassword!456',
      });
    expect(wrongChange.status).toBe(401);

    const changeRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'ValidPassword!123',
        newPassword: 'NewStrongPassword!456',
      });
    expect(changeRes.status).toBe(200);

    const oldAccessCheck = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(oldAccessCheck.status).toBe(401);

    const oldRefreshCheck = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');
    expect(oldRefreshCheck.status).toBe(401);

    const newLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'NewStrongPassword!456' });
    expect(newLoginRes.status).toBe(200);
  });

  it('enforces login rate limiting after 5 attempts', async () => {
    await createTestAdmin({
      email: 'rate@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    for (let i = 0; i < 5; i += 1) {
      const attempt = await request(app)
        .post('/api/auth/login')
        .send({ email: 'rate@mandal.test', password: 'WrongPassword!123' });
      expect(attempt.status).toBe(401);
    }

    const sixthAttempt = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rate@mandal.test', password: 'ValidPassword!123' });
    expect(sixthAttempt.status).toBe(429);
  });

  it('enforces password reset rate limiting after 5 attempts and preserves /api/health', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.success).toBe(true);

    for (let i = 0; i < 5; i += 1) {
      const attempt = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: 'invalid-token-value-at-least-32-characters-long',
          newPassword: 'ValidPassword!123',
        });
      expect(attempt.status).toBe(400);
    }

    const sixthResetAttempt = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: 'invalid-token-value-at-least-32-characters-long',
        newPassword: 'ValidPassword!123',
      });
    expect(sixthResetAttempt.status).toBe(429);
  });
});
