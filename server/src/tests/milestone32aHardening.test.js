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
import { recordActivity } from '../services/activityLogService.js';
import {
  resetEmailTransporter,
  setEmailTransporter,
} from '../services/emailService.js';
import { generateOpaqueToken, hashToken } from '../utils/crypto.js';
import { signAccessToken } from '../utils/jwt.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

describe('Milestone 3.2A.1 Security Corrections & Missing Coverage Suite', () => {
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
    vi.restoreAllMocks();
  });

  function extractTokenFromMail(sendMailMock, callIndex = 0) {
    const mailArgs = sendMailMock.mock.calls[callIndex][0];
    const match = mailArgs.text.match(/token=([^&\s]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }

  it('excludes pending Super Admins from last-active-Super-Admin quorum across deactivation and demotion', async () => {
    const superCompleted = await createTestAdmin({
      fullName: 'Completed Super Admin',
      email: 'completed-super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'completed',
    });
    const superPending = await createTestAdmin({
      fullName: 'Pending Super Admin',
      email: 'pending-super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'pending',
    });
    const helperCompletedSuper = await createTestAdmin({
      fullName: 'Helper Completed Super',
      email: 'helper-super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'completed',
    });

    const helperLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'helper-super@mandal.test', password: 'SuperPassword!123' });
    const helperToken = helperLogin.body.data.accessToken;

    // Deactivate helper first so only superCompleted + superPending remain.
    const deactivateHelper = await request(app)
      .patch(`/api/admins/${superCompleted._id}`)
      .set('Authorization', `Bearer ${helperToken}`)
      .send({ isActive: false });
    expect(deactivateHelper.status).toBe(200);

    // Now helperCompletedSuper is the ONLY completed active Super Admin; superPending is pending.
    // A second completed Super Admin is required to call PATCH on helperCompletedSuper, so let's
    // reactivate superCompleted, then verify superCompleted cannot be deactivated/demoted if helper is deactivated.
    await Admin.findByIdAndUpdate(superCompleted._id, { isActive: true });
    await Admin.findByIdAndUpdate(helperCompletedSuper._id, { isActive: false });

    // Direct guard + service check: with 1 completed + 1 pending Super Admin,
    // deactivating or demoting the sole completed Super Admin MUST be rejected (409).
    const { updateAdmin } = await import('../services/adminService.js');
    await expect(
      updateAdmin({
        targetAdminId: superCompleted._id.toString(),
        updates: { isActive: false },
        actorAdmin: helperCompletedSuper,
      })
    ).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      updateAdmin({
        targetAdminId: superCompleted._id.toString(),
        updates: { role: 'content_admin' },
        actorAdmin: helperCompletedSuper,
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    const superCompletedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'completed-super@mandal.test', password: 'SuperPassword!123' });
    const completedToken = superCompletedLogin.body.data.accessToken;

    // Pending Super Admin itself CAN be demoted/deactivated because superCompleted remains active.
    const demotePending = await request(app)
      .patch(`/api/admins/${superPending._id}`)
      .set('Authorization', `Bearer ${completedToken}`)
      .send({ role: 'content_admin' });
    expect(demotePending.status).toBe(200);

    // Restore superPending as pending Super Admin, and bring back helper briefly to issue calls against superCompleted.
    await Admin.findByIdAndUpdate(superPending._id, {
      role: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      onboardingStatus: 'pending',
    });
    await Admin.findByIdAndUpdate(helperCompletedSuper._id, { isActive: true });
    const helperLogin2 = await request(app)
      .post('/api/auth/login')
      .send({ email: 'helper-super@mandal.test', password: 'SuperPassword!123' });
    const helperToken2 = helperLogin2.body.data.accessToken;
    // Deactivate helperCompletedSuper via DB right after issuing superCompleted deactivation? No, use superCompleted ->
    // Actually: if superCompleted tries to deactivate helperCompletedSuper while superPending is pending,
    // wait: if there are 2 completed + 1 pending, deactivating 1 leaves 1 completed.
    // To test via HTTP when 1 completed + 1 pending exist, test assertNotLastActiveSuperAdmin via updateAdmin or concurrent!
    // Even better: call updateAdmin when 1 completed + 1 pending exist (e.g., actor is a second request? No, self-protection blocks self-deactivation, so let's verify BOTH:
    // 1. Concurrent deactivation/demotion of 2 completed + 1 pending leaves >= 1 completed active Super Admin!
    const [r1, r2] = await Promise.all([
      request(app)
        .patch(`/api/admins/${superCompleted._id}`)
        .set('Authorization', `Bearer ${helperToken2}`)
        .send({ isActive: false }),
      request(app)
        .patch(`/api/admins/${helperCompletedSuper._id}`)
        .set('Authorization', `Bearer ${completedToken}`)
        .send({ isActive: false }),
    ]);
    expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([200, 409]);

    const remainingCompleted = await Admin.countDocuments({
      role: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'completed',
    });
    expect(remainingCompleted).toBe(1);

    // Concurrent demotion with a pending Super Admin present also keeps 1 completed Super Admin.
    const demoteTestA = await createTestAdmin({
      email: 'demote-quorum-a@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'completed',
    });
    const demoteTestB = await createTestAdmin({
      email: 'demote-quorum-b@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'completed',
    });
    // Ensure only demoteTestA, demoteTestB (completed), and superPending (pending) exist as active Super Admins.
    await Admin.updateMany(
      { _id: { $in: [superCompleted._id, helperCompletedSuper._id] } },
      { $set: { isActive: false } }
    );

    const demoteLoginA = await request(app)
      .post('/api/auth/login')
      .send({ email: 'demote-quorum-a@mandal.test', password: 'SuperPassword!123' });
    const demoteLoginB = await request(app)
      .post('/api/auth/login')
      .send({ email: 'demote-quorum-b@mandal.test', password: 'SuperPassword!123' });

    const [d1, d2] = await Promise.all([
      request(app)
        .patch(`/api/admins/${demoteTestA._id}`)
        .set('Authorization', `Bearer ${demoteLoginB.body.data.accessToken}`)
        .send({ role: 'content_admin' }),
      request(app)
        .patch(`/api/admins/${demoteTestB._id}`)
        .set('Authorization', `Bearer ${demoteLoginA.body.data.accessToken}`)
        .send({ role: 'content_admin' }),
    ]);
    expect([d1.status, d2.status].sort((a, b) => a - b)).toEqual([200, 409]);

    const remainingCompletedAfterDemotion = await Admin.countDocuments({
      role: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'completed',
    });
    expect(remainingCompletedAfterDemotion).toBe(1);
  });

  it('implements POST /api/admins/:id/resend-setup with RBAC, invalidation, commit-then-send, SMTP failure cleanup, and rate limiting', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const contentAdmin = await createTestAdmin({
      email: 'completed-content@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      onboardingStatus: 'completed',
    });
    const deactivatedPending = await createTestAdmin({
      email: 'inactive-pending@mandal.test',
      password: 'TempPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      isActive: false,
      onboardingStatus: 'pending',
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    const contentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'completed-content@mandal.test', password: 'ContentPassword!123' });
    const contentToken = contentLogin.body.data.accessToken;

    const sendMail = vi.fn().mockResolvedValue({ messageId: 'resend-ok' });
    setEmailTransporter({ sendMail });

    const createPendingRes = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Pending Target One',
        email: 'pending-one@mandal.test',
        role: 'content_admin',
      });
    const pendingOneId = createPendingRes.body.data.admin.id;
    const firstSetupToken = extractTokenFromMail(sendMail, 0);

    const createPendingTwo = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Pending Target Two',
        email: 'pending-two@mandal.test',
        role: 'events_gallery_admin',
      });
    const pendingTwoId = createPendingTwo.body.data.admin.id;

    // RBAC & Validation checks
    expect(
      (await request(app).post(`/api/admins/${pendingOneId}/resend-setup`)).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .post(`/api/admins/${pendingOneId}/resend-setup`)
          .set('Authorization', `Bearer ${contentToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/admins/not-valid-id/resend-setup')
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);

    // Rejects completed and deactivated admins.
    expect(
      (
        await request(app)
          .post(`/api/admins/${contentAdmin._id}/resend-setup`)
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .post(`/api/admins/${deactivatedPending._id}/resend-setup`)
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);

    // Verify DB transaction commits BEFORE SMTP runs on resend.
    let committedBeforeMail = false;
    let resentToken = null;
    setEmailTransporter({
      sendMail: vi.fn(async (mail) => {
        const match = mail.text.match(/token=([^&\s]+)/);
        resentToken = decodeURIComponent(match[1]);
        const tokenDoc = await PasswordResetToken.findOne({
          tokenHash: hashToken(resentToken),
          purpose: 'setup',
          usedAt: null,
        });
        const auditDoc = await ActivityLog.findOne({
          action: 'admin.onboarding.resend_initiate',
          resourceId: pendingOneId,
        });
        committedBeforeMail = Boolean(tokenDoc && auditDoc);
        return { messageId: 'resend-tx-verified' };
      }),
    });

    const resendRes = await request(app)
      .post(`/api/admins/${pendingOneId}/resend-setup`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(resendRes.status).toBe(200);
    expect(committedBeforeMail).toBe(true);
    expect(JSON.stringify(resendRes.body)).not.toContain(resentToken);
    expect(JSON.stringify(resendRes.body)).not.toContain('token=');

    // First token invalidated; new token works.
    const oldTokenAttempt = await request(app)
      .post('/api/auth/setup-password')
      .send({ token: firstSetupToken, newPassword: 'StrongPassword!789' });
    expect(oldTokenAttempt.status).toBe(400);

    // Rate limiting: 4 more allowed (total 5), 6th returns 429; pendingTwoId unaffected.
    setEmailTransporter({
      sendMail: vi.fn().mockResolvedValue({ messageId: 'ok' }),
    });
    for (let i = 0; i < 4; i += 1) {
      const r = await request(app)
        .post(`/api/admins/${pendingOneId}/resend-setup`)
        .set('Authorization', `Bearer ${superToken}`);
      expect(r.status).toBe(200);
    }
    const sixthResend = await request(app)
      .post(`/api/admins/${pendingOneId}/resend-setup`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(sixthResend.status).toBe(429);

    // SMTP failure on pendingTwoId resend: cleans up token, preserves 502, logs safely.
    setEmailTransporter({
      sendMail: vi.fn().mockRejectedValue(new Error('SMTP unreachable')),
    });
    const failedResend = await request(app)
      .post(`/api/admins/${pendingTwoId}/resend-setup`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(failedResend.status).toBe(502);
    const activeTwoTokens = await PasswordResetToken.countDocuments({
      admin: pendingTwoId,
      purpose: 'setup',
      usedAt: null,
    });
    expect(activeTwoTokens).toBe(0);
  });

  it('enforces POST /api/admins creation rate limiting and separates /setup-password limiter from /reset-password', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    setEmailTransporter({
      sendMail: vi.fn().mockResolvedValue({ messageId: 'ok' }),
    });

    for (let i = 0; i < 10; i += 1) {
      const createRes = await request(app)
        .post('/api/admins')
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          fullName: `Batch Admin ${i}`,
          email: `batch-${i}@mandal.test`,
          role: 'content_admin',
        });
      expect(createRes.status).toBe(201);
    }

    const eleventhCreate = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Batch Admin 10',
        email: 'batch-10@mandal.test',
        role: 'content_admin',
      });
    expect(eleventhCreate.status).toBe(429);

    // Exhaust passwordResetLimiter (5 attempts -> 429).
    for (let i = 0; i < 5; i += 1) {
      const r = await request(app)
        .post('/api/auth/reset-password')
        .send({ token: 'r'.repeat(40), newPassword: 'StrongPassword!123' });
      expect(r.status).toBe(400);
    }
    expect(
      (
        await request(app)
          .post('/api/auth/reset-password')
          .send({ token: 'r'.repeat(40), newPassword: 'StrongPassword!123' })
      ).status
    ).toBe(429);

    // Separate setupPasswordLimiter still permits up to 5 attempts before returning 429.
    for (let i = 0; i < 5; i += 1) {
      const s = await request(app)
        .post('/api/auth/setup-password')
        .send({ token: 's'.repeat(40), newPassword: 'StrongPassword!123' });
      expect(s.status).toBe(400);
    }
    expect(
      (
        await request(app)
          .post('/api/auth/setup-password')
          .send({ token: 's'.repeat(40), newPassword: 'StrongPassword!123' })
      ).status
    ).toBe(429);
  });

  it('closes all remaining Milestone 3.2A security and validation edge-case tests', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    // 1. Deactivated pending admin rejected by POST /api/auth/setup-password.
    const deactivatedPending = await createTestAdmin({
      email: 'deact-pending@mandal.test',
      password: 'TempPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      isActive: false,
      onboardingStatus: 'pending',
    });
    const rawDeactSetupToken = 'deactivated-pending-setup-token-32-chars-long';
    await PasswordResetToken.create({
      admin: deactivatedPending._id,
      tokenHash: hashToken(rawDeactSetupToken),
      purpose: 'setup',
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    const deactSetupRes = await request(app)
      .post('/api/auth/setup-password')
      .send({ token: rawDeactSetupToken, newPassword: 'StrongPassword!123' });
    expect(deactSetupRes.status).toBe(403);
    const stillPending = await Admin.findById(deactivatedPending._id);
    expect(stillPending.onboardingStatus).toBe('pending');
    expect(stillPending.isActive).toBe(false);

    // 2. Weak password & unknown fields rejected by POST /api/auth/setup-password.
    expect(
      (
        await request(app)
          .post('/api/auth/setup-password')
          .send({ token: 'a'.repeat(40), newPassword: 'weak' })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/auth/setup-password')
          .send({
            token: 'a'.repeat(40),
            newPassword: 'StrongPassword!123',
            role: 'super_admin',
          })
      ).status
    ).toBe(400);

    // 3. Pending admin rejected by GET /api/auth/me and POST /api/auth/refresh.
    const activePending = await createTestAdmin({
      email: 'active-pending@mandal.test',
      password: 'TempPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      isActive: true,
      onboardingStatus: 'pending',
    });
    const pendingJwt = signAccessToken({
      adminId: activePending._id,
      tokenVersion: activePending.tokenVersion,
    });
    const pendingMeRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${pendingJwt}`);
    expect(pendingMeRes.status).toBe(403);

    const rawPendingRefresh = generateOpaqueToken(64);
    await RefreshToken.create({
      admin: activePending._id,
      tokenHash: hashToken(rawPendingRefresh),
      familyId: 'pending-family-test',
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    const pendingRefreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [`refreshToken=${rawPendingRefresh}`])
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');
    expect(pendingRefreshRes.status).toBe(403);
    const activePendingFamily = await RefreshToken.countDocuments({
      familyId: 'pending-family-test',
      revokedAt: null,
    });
    expect(activePendingFamily).toBe(0);

    // 4. HTTP PATCH deactivation revokes sessions & refresh tokens.
    const activeContent = await createTestAdmin({
      email: 'session-target@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    const targetLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'session-target@mandal.test', password: 'ContentPassword!123' });
    const targetAccess = targetLogin.body.data.accessToken;
    const targetCookie = targetLogin.headers['set-cookie'][0];

    const deactRes = await request(app)
      .patch(`/api/admins/${activeContent._id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ isActive: false });
    expect(deactRes.status).toBe(200);

    const activeTargetRefreshTokens = await RefreshToken.countDocuments({
      admin: activeContent._id,
      revokedAt: null,
    });
    expect(activeTargetRefreshTokens).toBe(0);

    expect(
      (
        await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${targetAccess}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/auth/refresh')
          .set('Cookie', targetCookie)
          .set('X-Requested-With', 'XMLHttpRequest')
          .set('Origin', 'http://localhost:5173')
      ).status
    ).toBe(401);

    // 5. Concurrent duplicate-email admin creation returns one 201 and one 409.
    setEmailTransporter({
      sendMail: vi.fn().mockResolvedValue({ messageId: 'ok' }),
    });
    const [dupA, dupB] = await Promise.all([
      request(app)
        .post('/api/admins')
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          fullName: 'Race Admin',
          email: 'race-dup@mandal.test',
          role: 'content_admin',
        }),
      request(app)
        .post('/api/admins')
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          fullName: 'Race Admin',
          email: 'race-dup@mandal.test',
          role: 'content_admin',
        }),
    ]);
    expect([dupA.status, dupB.status].sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await Admin.countDocuments({ email: 'race-dup@mandal.test' })).toBe(1);

    // 6. Activity-log same-day YYYY-MM-DD, full ISO datetime, resourceType, and ReDoS-safe search filters.
    await ActivityLog.create([
      {
        actorEmail: 'day-audit+one@mandal.test',
        actorRole: SYSTEM_ROLES.SUPER_ADMIN,
        action: 'audit.day.check',
        resourceType: 'page',
        summary: 'Midday [audit+item] entry',
        createdAt: new Date('2026-12-23T15:30:00.000Z'),
      },
      {
        actorEmail: 'day-audit+two@mandal.test',
        actorRole: SYSTEM_ROLES.SUPER_ADMIN,
        action: 'audit.day.check',
        resourceType: 'setting',
        summary: 'Late night entry',
        createdAt: new Date('2026-12-23T23:59:59.000Z'),
      },
    ]);

    const sameDayLogs = await request(app)
      .get('/api/activity-logs?fromDate=2026-12-23&toDate=2026-12-23&action=audit.day.check')
      .set('Authorization', `Bearer ${superToken}`);
    expect(sameDayLogs.status).toBe(200);
    expect(sameDayLogs.body.data.logs).toHaveLength(2);

    const isoFilteredLogs = await request(app)
      .get(
        '/api/activity-logs?fromDate=2026-12-23T14:00:00.000Z&toDate=2026-12-23T18:00:00.000Z&resourceType=page&search=%5Baudit%2Bitem%5D'
      )
      .set('Authorization', `Bearer ${superToken}`);
    expect(isoFilteredLogs.status).toBe(200);
    expect(isoFilteredLogs.body.data.logs).toHaveLength(1);
    expect(isoFilteredLogs.body.data.logs[0].actorEmail).toBe(
      'day-audit+one@mandal.test'
    );

    // 7. Pagination boundaries and strict unknown query rejection.
    expect(
      (
        await request(app)
          .get('/api/admins?limit=101')
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .get('/api/admins?page=0')
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .get('/api/admins?unexpected=1')
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .get('/api/activity-logs?limit=101')
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .get('/api/activity-logs?unexpected=1')
          .set('Authorization', `Bearer ${superToken}`)
      ).status
    ).toBe(400);

    // 8. SMTP failure combined with token-cleanup failure AND audit-log failure during onboarding.
    setEmailTransporter({
      sendMail: vi.fn().mockRejectedValue(new Error('SMTP connection refused')),
    });
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const sensitiveCleanupErr = new Error(
      'mongodb+srv://dbUser:secretOnboardPass!@cluster0.mongodb.net/?token=setupTok999'
    );
    sensitiveCleanupErr.name = 'MongoServerError';
    const cleanupSpy = vi
      .spyOn(PasswordResetToken, 'findOneAndUpdate')
      .mockRejectedValueOnce(sensitiveCleanupErr);

    const onboardCleanupFailRes = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Cleanup Fail Admin',
        email: 'cleanup-fail@mandal.test',
        role: 'content_admin',
      });
    expect(onboardCleanupFailRes.status).toBe(502);

    const failedOnboardAudit = await ActivityLog.findOne({
      action: 'admin.onboarding.delivery_failed',
      'metadata.targetEmail': 'cleanup-fail@mandal.test',
    });
    expect(failedOnboardAudit).not.toBeNull();
    expect(failedOnboardAudit.metadata.cleanupSucceeded).toBe(false);
    expect(failedOnboardAudit.metadata.cleanupStatus).toBe('failed');
    expect(failedOnboardAudit.metadata.cleanupErrorCategory).toBe(
      'database_server_error'
    );
    cleanupSpy.mockRestore();

    const sensitiveAuditErr = new Error(
      'mongodb+srv://audit:auditSecret999@cluster0.mongodb.net'
    );
    sensitiveAuditErr.name = 'MongoNetworkError';
    const originalCreate = ActivityLog.create.bind(ActivityLog);
    const auditCreateSpy = vi
      .spyOn(ActivityLog, 'create')
      .mockImplementation(async (doc, options) => {
        if (!Array.isArray(doc) && doc?.action === 'admin.onboarding.delivery_failed') {
          throw sensitiveAuditErr;
        }
        return originalCreate(doc, options);
      });

    const onboardAuditFailRes = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Audit Fail Admin',
        email: 'audit-fail@mandal.test',
        role: 'content_admin',
      });
    expect(onboardAuditFailRes.status).toBe(502);
    auditCreateSpy.mockRestore();

    const allConsoleOutput = JSON.stringify(consoleErrorSpy.mock.calls);
    expect(allConsoleOutput).not.toContain('secretOnboardPass!');
    expect(allConsoleOutput).not.toContain('auditSecret999');
    expect(allConsoleOutput).not.toContain('setupTok999');
    expect(allConsoleOutput).not.toContain('mongodb+srv://');
    consoleErrorSpy.mockRestore();

    // Ensure recordActivity import remains exercised cleanly.
    const directLog = await recordActivity({
      action: 'test.direct',
      resourceType: 'auth',
      summary: 'Direct log check',
    });
    expect(directLog.action).toBe('test.direct');
  });

  it('serializes concurrent POST /api/admins/:id/resend-setup requests with zero or one existing setup token', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    // Scenario A: Two simultaneous resends when ZERO unused setup tokens exist (e.g. after initial SMTP failure).
    setEmailTransporter({
      sendMail: vi.fn().mockRejectedValue(new Error('Initial SMTP outage')),
    });
    const failedInit = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Concurrent Resend Zero',
        email: 'concurrent-zero@mandal.test',
        role: 'content_admin',
      });
    expect(failedInit.status).toBe(502);
    const zeroTarget = await Admin.findOne({ email: 'concurrent-zero@mandal.test' });
    expect(
      await PasswordResetToken.countDocuments({
        admin: zeroTarget._id,
        purpose: 'setup',
        usedAt: null,
      })
    ).toBe(0);

    const issuedTokensZero = [];
    setEmailTransporter({
      sendMail: vi.fn(async (mail) => {
        const match = mail.text.match(/token=([^&\s]+)/);
        if (match) issuedTokensZero.push(decodeURIComponent(match[1]));
        return { messageId: `zero-${issuedTokensZero.length}` };
      }),
    });

    const [zeroRes1, zeroRes2] = await Promise.all([
      request(app)
        .post(`/api/admins/${zeroTarget._id}/resend-setup`)
        .set('Authorization', `Bearer ${superToken}`),
      request(app)
        .post(`/api/admins/${zeroTarget._id}/resend-setup`)
        .set('Authorization', `Bearer ${superToken}`),
    ]);
    expect(zeroRes1.status).toBe(200);
    expect(zeroRes2.status).toBe(200);
    expect(issuedTokensZero).toHaveLength(2);
    expect(issuedTokensZero[0]).not.toBe(issuedTokensZero[1]);

    const activeZeroTokens = await PasswordResetToken.find({
      admin: zeroTarget._id,
      purpose: 'setup',
      usedAt: null,
    });
    expect(activeZeroTokens).toHaveLength(1);

    const zeroWinningToken = issuedTokensZero.find(
      (raw) => hashToken(raw) === activeZeroTokens[0].tokenHash
    );
    const zeroLosingToken = issuedTokensZero.find(
      (raw) => hashToken(raw) !== activeZeroTokens[0].tokenHash
    );
    expect(zeroWinningToken).toBeTruthy();
    expect(zeroLosingToken).toBeTruthy();

    // Losing token was invalidated; winning token completes setup cleanly.
    const loseSetupAttempt = await request(app)
      .post('/api/auth/setup-password')
      .send({ token: zeroLosingToken, newPassword: 'FinalPassword!123' });
    expect(loseSetupAttempt.status).toBe(400);

    const winSetupAttempt = await request(app)
      .post('/api/auth/setup-password')
      .send({ token: zeroWinningToken, newPassword: 'FinalPassword!123' });
    expect(winSetupAttempt.status).toBe(200);
    expect(winSetupAttempt.body.data.admin.onboardingStatus).toBe('completed');

    const zeroAdminAfter = await Admin.findById(zeroTarget._id);
    expect(zeroAdminAfter.onboardingStatus).toBe('completed');
    expect(zeroAdminAfter.onboardingLockVersion).toBe(2);

    const postSetupLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'concurrent-zero@mandal.test', password: 'FinalPassword!123' });
    expect(postSetupLogin.status).toBe(200);

    // Scenario B: Two simultaneous resends when ONE unused setup token already exists.
    const sentOneFlow = [];
    setEmailTransporter({
      sendMail: vi.fn(async (mail) => {
        const match = mail.text.match(/token=([^&\s]+)/);
        if (match) sentOneFlow.push(decodeURIComponent(match[1]));
        return { messageId: `one-${sentOneFlow.length}` };
      }),
    });
    const initOne = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Concurrent Resend One',
        email: 'concurrent-one@mandal.test',
        role: 'events_gallery_admin',
      });
    expect(initOne.status).toBe(201);
    const oneTargetId = initOne.body.data.admin.id;
    const initialTokenOne = sentOneFlow[0];

    const [oneRes1, oneRes2] = await Promise.all([
      request(app)
        .post(`/api/admins/${oneTargetId}/resend-setup`)
        .set('Authorization', `Bearer ${superToken}`),
      request(app)
        .post(`/api/admins/${oneTargetId}/resend-setup`)
        .set('Authorization', `Bearer ${superToken}`),
    ]);
    expect(oneRes1.status).toBe(200);
    expect(oneRes2.status).toBe(200);
    expect(sentOneFlow).toHaveLength(3);

    const activeOneTokens = await PasswordResetToken.find({
      admin: oneTargetId,
      purpose: 'setup',
      usedAt: null,
    });
    expect(activeOneTokens).toHaveLength(1);
    expect(activeOneTokens[0].tokenHash).not.toBe(hashToken(initialTokenOne));

    const winningOneToken = sentOneFlow
      .slice(1)
      .find((raw) => hashToken(raw) === activeOneTokens[0].tokenHash);
    expect(winningOneToken).toBeTruthy();
    expect(
      (
        await request(app)
          .post('/api/auth/setup-password')
          .send({ token: initialTokenOne, newPassword: 'FinalPassword!456' })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/auth/setup-password')
          .send({ token: winningOneToken, newPassword: 'FinalPassword!456' })
      ).status
    ).toBe(200);
  });

  it('runs adminCreateLimiter before body validation and rejects impossible calendar dates across ISO formats and cross-day boundaries', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    await createTestAdmin({
      email: 'content@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    const contentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'content@mandal.test', password: 'ContentPassword!123' });
    const contentToken = contentLogin.body.data.accessToken;

    // 1. Auth & RBAC run before adminCreateLimiter, and adminCreateLimiter runs before body validation.
    expect((await request(app).post('/api/admins').send({})).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/admins')
          .set('Authorization', `Bearer ${contentToken}`)
          .send({})
      ).status
    ).toBe(403);

    for (let i = 0; i < 10; i += 1) {
      const invalidRes = await request(app)
        .post('/api/admins')
        .set('Authorization', `Bearer ${superToken}`)
        .send({ fullName: 'X' });
      expect(invalidRes.status).toBe(400);
    }
    const eleventhInvalid = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({ fullName: 'X' });
    expect(eleventhInvalid.status).toBe(429);

    // 2. Reject impossible calendar dates in both YYYY-MM-DD and full ISO datetime formats.
    const invalidDates = [
      '2026-02-29',
      '2026-02-30T10:00:00Z',
      '2026-04-31T10:00:00Z',
      '2026-02-29T10:00:00Z',
      '2026-04-31',
      '2026-13-01',
      '2026-12-31T25:00:00Z',
    ];
    for (const badDate of invalidDates) {
      expect(
        (
          await request(app)
            .get(`/api/activity-logs?fromDate=${encodeURIComponent(badDate)}`)
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .get(`/api/activity-logs?toDate=${encodeURIComponent(badDate)}`)
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
    }

    // 3. Leap year, month/year boundary, timezone-offset ISO, and cross-day filtering.
    await ActivityLog.create([
      {
        actorEmail: 'leap@mandal.test',
        actorRole: SYSTEM_ROLES.SUPER_ADMIN,
        action: 'audit.boundary.check',
        resourceType: 'admin',
        summary: 'Leap day event',
        createdAt: new Date('2024-02-29T12:00:00.000Z'),
      },
      {
        actorEmail: 'yearend@mandal.test',
        actorRole: SYSTEM_ROLES.SUPER_ADMIN,
        action: 'audit.boundary.check',
        resourceType: 'admin',
        summary: 'New years eve event',
        createdAt: new Date('2026-12-31T23:59:59.500Z'),
      },
      {
        actorEmail: 'newyear@mandal.test',
        actorRole: SYSTEM_ROLES.SUPER_ADMIN,
        action: 'audit.boundary.check',
        resourceType: 'admin',
        summary: 'New years day event',
        createdAt: new Date('2027-01-01T00:00:00.500Z'),
      },
      {
        actorEmail: 'nextday@mandal.test',
        actorRole: SYSTEM_ROLES.SUPER_ADMIN,
        action: 'audit.boundary.check',
        resourceType: 'admin',
        summary: 'Excluded next day midnight',
        createdAt: new Date('2027-01-02T00:00:00.000Z'),
      },
    ]);

    const leapRes = await request(app)
      .get('/api/activity-logs?fromDate=2024-02-29&toDate=2024-02-29T23:59:59.999Z&action=audit.boundary.check')
      .set('Authorization', `Bearer ${superToken}`);
    expect(leapRes.status).toBe(200);
    expect(leapRes.body.data.logs).toHaveLength(1);
    expect(leapRes.body.data.logs[0].actorEmail).toBe('leap@mandal.test');

    const crossYearRes = await request(app)
      .get('/api/activity-logs?fromDate=2026-12-31&toDate=2027-01-01&action=audit.boundary.check')
      .set('Authorization', `Bearer ${superToken}`);
    expect(crossYearRes.status).toBe(200);
    expect(crossYearRes.body.data.logs.map((l) => l.actorEmail).sort()).toEqual([
      'newyear@mandal.test',
      'yearend@mandal.test',
    ]);

    // Valid ISO with timezone offset (-05:00 on 2026-12-31T18:59:59-05:00 === 2026-12-31T23:59:59.000Z)
    const offsetRes = await request(app)
      .get(
        `/api/activity-logs?fromDate=${encodeURIComponent('2026-12-31T18:59:59-05:00')}&toDate=${encodeURIComponent('2027-01-01T00:00:01Z')}&action=audit.boundary.check`
      )
      .set('Authorization', `Bearer ${superToken}`);
    expect(offsetRes.status).toBe(200);
    expect(offsetRes.body.data.logs.map((l) => l.actorEmail).sort()).toEqual([
      'newyear@mandal.test',
      'yearend@mandal.test',
    ]);
  });
});
