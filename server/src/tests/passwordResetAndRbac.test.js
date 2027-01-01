import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { PasswordResetToken } from '../models/PasswordResetToken.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Role } from '../models/Role.js';
import { seedInitialSuperAdmin, seedRoles } from '../scripts/seed.js';
import { recordActivity } from '../services/activityLogService.js';
import { assertNotLastActiveSuperAdmin } from '../services/adminGuardService.js';
import {
  resetEmailTransporter,
  setEmailTransporter,
} from '../services/emailService.js';
import { hashToken } from '../utils/crypto.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

describe('Milestone 3.1 Password Reset, RBAC, Super Admin Guard, Audit Logs & Seed', () => {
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

  afterEach(() => {
    resetEmailTransporter();
  });

  function extractTokenFromMail(sendMailMock) {
    const mailArgs = sendMailMock.mock.calls[0][0];
    const match = mailArgs.text.match(/token=([^\s]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }

  it('enforces RBAC so only Super Admin can initiate password reset', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'mock-id' });
    setEmailTransporter({ sendMail });

    const contentAdmin = await createTestAdmin({
      email: 'content@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    const eventsAdmin = await createTestAdmin({
      email: 'events@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
    });

    const contentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'content@mandal.test', password: 'ValidPassword!123' });

    const forbiddenRes = await request(app)
      .post(`/api/admins/${eventsAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${contentLogin.body.data.accessToken}`);

    expect(forbiddenRes.status).toBe(403);
    expect(sendMail).not.toHaveBeenCalled();

    const unauthRes = await request(app).post(
      `/api/admins/${contentAdmin._id}/reset-password`
    );
    expect(unauthRes.status).toBe(401);

    // Live DB role permission check via /api/auth/me
    const eventsLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'events@mandal.test', password: 'ValidPassword!123' });
    const eventsMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${eventsLogin.body.data.accessToken}`);
    expect(eventsMe.status).toBe(200);
    expect(eventsMe.body.data.admin.role.permissions).toEqual([
      'dashboard:view',
      'media:read',
      'media:manage',
      'events:manage',
      'gallery:manage',
    ]);
  });

  it('completes end-to-end password reset, revokes existing sessions, and rejects token reuse', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'mock-id' });
    setEmailTransporter({ sendMail });

    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const targetAdmin = await createTestAdmin({
      email: 'content@mandal.test',
      password: 'OldPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const targetLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'content@mandal.test', password: 'OldPassword!123' });
    const oldTargetCookie = targetLogin.headers['set-cookie'][0];

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });

    const initRes = await request(app)
      .post(`/api/admins/${targetAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superLogin.body.data.accessToken}`);

    expect(initRes.status).toBe(200);
    expect(sendMail).toHaveBeenCalledTimes(1);

    const rawResetToken = extractTokenFromMail(sendMail);
    expect(rawResetToken).toBeTruthy();

    // Ensure raw reset token is never stored or logged in plaintext.
    const storedReset = await PasswordResetToken.findOne({
      admin: targetAdmin._id,
    });
    expect(storedReset.tokenHash).toBe(hashToken(rawResetToken));
    const initAudit = await ActivityLog.findOne({
      action: 'admin.password_reset.initiate',
    });
    expect(JSON.stringify(initAudit.toObject())).not.toContain(rawResetToken);

    const completeRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: rawResetToken,
        newPassword: 'ResetPassword!789',
      });
    expect(completeRes.status).toBe(200);

    // Existing target sessions must be revoked.
    const refreshAfterReset = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', oldTargetCookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');
    expect(refreshAfterReset.status).toBe(401);

    // Token reuse must fail.
    const reuseRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: rawResetToken,
        newPassword: 'AnotherPassword!999',
      });
    expect(reuseRes.status).toBe(400);

    // New password logs in cleanly.
    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'content@mandal.test', password: 'ResetPassword!789' });
    expect(newLogin.status).toBe(200);
  });

  it('rejects expired and invalid password reset tokens', async () => {
    const targetAdmin = await createTestAdmin({
      email: 'content@mandal.test',
      password: 'OldPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const expiredRaw = 'expired-reset-token-at-least-32-characters-long';
    await PasswordResetToken.create({
      admin: targetAdmin._id,
      tokenHash: hashToken(expiredRaw),
      expiresAt: new Date(Date.now() - 5000),
    });

    const expiredRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: expiredRaw, newPassword: 'ResetPassword!789' });
    expect(expiredRes.status).toBe(400);

    const invalidRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: 'unknown-reset-token-at-least-32-characters-long',
        newPassword: 'ResetPassword!789',
      });
    expect(invalidRes.status).toBe(400);
  });

  it('rolls back reset token creation if SMTP email delivery fails', async () => {
    const failingSendMail = vi
      .fn()
      .mockRejectedValue(new Error('SMTP connection refused'));
    setEmailTransporter({ sendMail: failingSendMail });

    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const targetAdmin = await createTestAdmin({
      email: 'content@mandal.test',
      password: 'OldPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });

    const res = await request(app)
      .post(`/api/admins/${targetAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superLogin.body.data.accessToken}`);

    expect(res.status).toBe(502);
    const activeTokens = await PasswordResetToken.countDocuments({
      admin: targetAdmin._id,
      usedAt: null,
    });
    expect(activeTokens).toBe(0);
  });

  it('protects fixed system roles and the last active Super Admin', async () => {
    await expect(
      Role.deleteOne({ name: SYSTEM_ROLES.SUPER_ADMIN })
    ).rejects.toThrow();

    const soleSuperAdmin = await createTestAdmin({
      email: 'sole-super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });

    await expect(
      assertNotLastActiveSuperAdmin({
        targetAdmin: soleSuperAdmin,
        nextIsActive: false,
      })
    ).rejects.toThrow('last active Super Admin');

    await expect(
      assertNotLastActiveSuperAdmin({
        targetAdmin: soleSuperAdmin,
        nextRoleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      })
    ).rejects.toThrow('last active Super Admin');

    // Adding a second active Super Admin permits deactivating the first.
    await createTestAdmin({
      email: 'second-super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });

    await expect(
      assertNotLastActiveSuperAdmin({
        targetAdmin: soleSuperAdmin,
        nextIsActive: false,
      })
    ).resolves.toBeUndefined();
  });

  it('enforces indefinite ActivityLog retention (no TTL) and redacts nested secrets', async () => {
    const indexes = await ActivityLog.collection.indexes();
    const hasTtl = indexes.some(
      (idx) => idx.expireAfterSeconds !== undefined
    );
    expect(hasTtl).toBe(false);

    const log = await recordActivity({
      actorEmail: 'audit@mandal.test',
      actorRole: SYSTEM_ROLES.SUPER_ADMIN,
      action: 'test.redaction',
      resourceType: 'auth',
      summary: 'Redaction test entry',
      metadata: {
        password: 'plain-password',
        nested: {
          refreshToken: 'opaque-token-123',
          authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.abc.def',
          safeField: 'visible-value',
        },
      },
    });

    expect(log.metadata.password).toBe('[REDACTED]');
    expect(log.metadata.nested.refreshToken).toBe('[REDACTED]');
    expect(log.metadata.nested.authorization).toBe('[REDACTED]');
    expect(log.metadata.nested.safeField).toBe('visible-value');
  });

  it('runs seedRoles and seedInitialSuperAdmin idempotently', async () => {
    const roleMap = await seedRoles();
    expect(Object.keys(roleMap)).toHaveLength(3);

    const firstSeed = await seedInitialSuperAdmin({
      name: 'Bootstrap Super Admin',
      email: 'bootstrap@mandal.test',
      password: 'BootstrapPassword!123',
    });
    expect(firstSeed.created).toBe(true);

    const secondSeed = await seedInitialSuperAdmin({
      name: 'Another Super Admin',
      email: 'another@mandal.test',
      password: 'BootstrapPassword!123',
    });
    expect(secondSeed.created).toBe(false);
    expect(secondSeed.reason).toBe('super_admin_exists');

    const totalAdmins = await Admin.countDocuments({});
    expect(totalAdmins).toBe(1);
    const totalRefresh = await RefreshToken.countDocuments({});
    expect(totalRefresh).toBe(0);
  });
});
