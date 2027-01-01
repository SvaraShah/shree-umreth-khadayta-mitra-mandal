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
import { recordActivity } from '../services/activityLogService.js';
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

describe('Milestone 3.2A Admin Management, Onboarding, Roles, Activity Logs & Dashboard APIs', () => {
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

  function extractTokenFromSetupMail(sendMailMock, callIndex = 0) {
    const mailArgs = sendMailMock.mock.calls[callIndex][0];
    const match = mailArgs.text.match(/token=([^&\s]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }

  it('supports Super Admin paginated listing, filtering, ReDoS-safe search, and strict validation on /api/admins', async () => {
    const superAdmin = await createTestAdmin({
      fullName: 'Primary Super Admin',
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    await createTestAdmin({
      fullName: 'Alpha Content+Lead',
      email: 'alpha+lead@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      isActive: true,
    });
    await createTestAdmin({
      fullName: 'Beta Events',
      email: 'beta@mandal.test',
      password: 'EventsPassword!123',
      roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
      isActive: false,
      onboardingStatus: 'pending',
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = loginRes.body.data.accessToken;

    // Paginated list never leaks passwordHash.
    const page1 = await request(app)
      .get('/api/admins?page=1&limit=2')
      .set('Authorization', `Bearer ${superToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.admins).toHaveLength(2);
    expect(page1.body.meta.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
    for (const item of page1.body.data.admins) {
      expect(item.passwordHash).toBeUndefined();
    }

    // Filter by role + isActive + onboardingStatus + regex-metacharacter search.
    const filtered = await request(app)
      .get('/api/admins?role=content_admin&isActive=true&search=Content%2BLead')
      .set('Authorization', `Bearer ${superToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.admins).toHaveLength(1);
    expect(filtered.body.data.admins[0].email).toBe('alpha+lead@mandal.test');

    const pendingFiltered = await request(app)
      .get('/api/admins?onboardingStatus=pending&isActive=false')
      .set('Authorization', `Bearer ${superToken}`);
    expect(pendingFiltered.status).toBe(200);
    expect(pendingFiltered.body.data.admins).toHaveLength(1);
    expect(pendingFiltered.body.data.admins[0].email).toBe('beta@mandal.test');

    // Invalid IDs and protected/unknown fields rejected cleanly.
    const invalidPatchId = await request(app)
      .patch('/api/admins/invalid-id')
      .set('Authorization', `Bearer ${superToken}`)
      .send({ fullName: 'Updated Name' });
    expect(invalidPatchId.status).toBe(400);

    const escalationPayload = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Escalation User',
        email: 'escalate@mandal.test',
        role: 'content_admin',
        permissions: ['admins:manage'],
      });
    expect(escalationPayload.status).toBe(400);

    const protectedPatchField = await request(app)
      .patch(`/api/admins/${superAdmin._id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tokenVersion: 99 });
    expect(protectedPatchField.status).toBe(400);

    const emptyPatch = await request(app)
      .patch(`/api/admins/${superAdmin._id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({});
    expect(emptyPatch.status).toBe(400);
  });

  it('implements secure admin onboarding, rejects pending logins, distinguishes setup vs reset tokens, and enforces single-use & expiry', async () => {
    await createTestAdmin({
      fullName: 'Primary Super Admin',
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    let committedBeforeMail = false;
    const sendMail = vi.fn(async (mail) => {
      const match = mail.text.match(/token=([^&\s]+)/);
      const rawToken = decodeURIComponent(match[1]);
      const tokenDoc = await PasswordResetToken.findOne({
        tokenHash: hashToken(rawToken),
        purpose: 'setup',
      });
      const adminDoc = await Admin.findOne({ email: 'newcontent@mandal.test' });
      committedBeforeMail = Boolean(tokenDoc && adminDoc);
      return { messageId: 'setup-msg-1' };
    });
    setEmailTransporter({ sendMail });

    const createRes = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'New Content Admin',
        email: 'NewContent@Mandal.test',
        role: 'content_admin',
      });

    expect(createRes.status).toBe(201);
    expect(committedBeforeMail).toBe(true);
    expect(createRes.body.data.admin.email).toBe('newcontent@mandal.test');
    expect(createRes.body.data.admin.onboardingStatus).toBe('pending');
    expect(createRes.body.data.admin.passwordHash).toBeUndefined();
    expect(JSON.stringify(createRes.body)).not.toContain('token=');

    const setupToken = extractTokenFromSetupMail(sendMail);
    expect(setupToken).toBeTruthy();

    // Audit log must never contain raw setup token or setup URL.
    const createAudit = await ActivityLog.findOne({ action: 'admin.create' });
    expect(createAudit).not.toBeNull();
    expect(JSON.stringify(createAudit.toObject())).not.toContain(setupToken);

    // Duplicate email returns 409.
    const duplicateRes = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Duplicate User',
        email: 'newcontent@mandal.test',
        role: 'content_admin',
      });
    expect(duplicateRes.status).toBe(409);

    // Pending admin cannot log in (401 on wrong password, 403 even with matching credentials).
    const pendingWrongPassLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'newcontent@mandal.test', password: 'SomePassword!123' });
    expect(pendingWrongPassLogin.status).toBe(401);

    await createTestAdmin({
      fullName: 'Known Pending Admin',
      email: 'pending-known@mandal.test',
      password: 'KnownPendingPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      onboardingStatus: 'pending',
    });
    const pendingKnownLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'pending-known@mandal.test',
        password: 'KnownPendingPassword!123',
      });
    expect(pendingKnownLogin.status).toBe(403);

    // Setup token cannot be used on ordinary /api/auth/reset-password, and pending admin cannot initiate reset.
    const setupOnResetEndpoint = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: setupToken, newPassword: 'ChosenPassword!123' });
    expect(setupOnResetEndpoint.status).toBe(400);

    const resetOnPendingAdmin = await request(app)
      .post(`/api/admins/${createRes.body.data.admin.id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(resetOnPendingAdmin.status).toBe(400);

    // Complete setup cleanly.
    const setupRes = await request(app)
      .post('/api/auth/setup-password')
      .send({ token: setupToken, newPassword: 'ChosenPassword!123' });
    expect(setupRes.status).toBe(200);
    expect(setupRes.body.data.admin.onboardingStatus).toBe('completed');

    // Setup token is single-use.
    const replaySetup = await request(app)
      .post('/api/auth/setup-password')
      .send({ token: setupToken, newPassword: 'AnotherPassword!123' });
    expect(replaySetup.status).toBe(400);

    // New admin can now log in with their chosen password.
    const completedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'newcontent@mandal.test', password: 'ChosenPassword!123' });
    expect(completedLogin.status).toBe(200);
    expect(completedLogin.body.data.admin.onboardingStatus).toBe('completed');

    // Expired setup token rejected, and deactivated pending admin cannot complete setup.
    const expiredPending = await createTestAdmin({
      email: 'expired-setup@mandal.test',
      password: 'TempPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      onboardingStatus: 'pending',
    });
    const rawExpiredSetup = 'expired-setup-token-minimum-32-characters-long';
    await PasswordResetToken.create({
      admin: expiredPending._id,
      tokenHash: hashToken(rawExpiredSetup),
      purpose: 'setup',
      expiresAt: new Date(Date.now() - 5000),
    });
    const expiredSetupRes = await request(app)
      .post('/api/auth/setup-password')
      .send({ token: rawExpiredSetup, newPassword: 'ChosenPassword!123' });
    expect(expiredSetupRes.status).toBe(400);

    // Ordinary password reset never reactivates a deactivated admin.
    const deactivatedAdmin = await createTestAdmin({
      email: 'deactivated@mandal.test',
      password: 'DeactivatedPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      isActive: false,
      onboardingStatus: 'completed',
    });
    const rawResetForInactive = 'inactive-admin-reset-token-32-characters-long';
    await PasswordResetToken.create({
      admin: deactivatedAdmin._id,
      tokenHash: hashToken(rawResetForInactive),
      purpose: 'reset',
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    });
    const inactiveResetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawResetForInactive, newPassword: 'NewPassword!456' });
    expect(inactiveResetRes.status).toBe(403);
    const stillInactive = await Admin.findById(deactivatedAdmin._id);
    expect(stillInactive.isActive).toBe(false);
  });

  it('handles SMTP failure during admin onboarding cleanly without exposing tokens or DB errors', async () => {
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
      sendMail: vi.fn().mockRejectedValue(new Error('SMTP connection timeout')),
    });

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const failCreate = await request(app)
      .post('/api/admins')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        fullName: 'Failed Onboarding Admin',
        email: 'failed-onboarding@mandal.test',
        role: 'content_admin',
      });

    expect(failCreate.status).toBe(502);
    expect(failCreate.body.success).toBe(false);

    const createdAdmin = await Admin.findOne({
      email: 'failed-onboarding@mandal.test',
    });
    expect(createdAdmin).not.toBeNull();
    expect(createdAdmin.onboardingStatus).toBe('pending');

    const activeSetupTokens = await PasswordResetToken.countDocuments({
      admin: createdAdmin._id,
      purpose: 'setup',
      usedAt: null,
    });
    expect(activeSetupTokens).toBe(0);

    const deliveryAudit = await ActivityLog.findOne({
      action: 'admin.onboarding.delivery_failed',
      resourceId: createdAdmin._id.toString(),
    });
    expect(deliveryAudit).not.toBeNull();
    expect(deliveryAudit.metadata.cleanupSucceeded).toBe(true);
    expect(deliveryAudit.metadata.cleanupStatus).toBe('invalidated');
    expect(deliveryAudit.metadata.deliveryErrorCategory).toBe(
      'smtp_delivery_error'
    );
    expect(JSON.stringify(deliveryAudit.toObject())).not.toContain('token=');
    consoleErrorSpy.mockRestore();
  });

  it('enforces self-protection, last active Super Admin concurrent HTTP protection, and session revocation on role/status changes', async () => {
    const superA = await createTestAdmin({
      fullName: 'Super Admin A',
      email: 'super-a@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const superB = await createTestAdmin({
      fullName: 'Super Admin B',
      email: 'super-b@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const contentAdmin = await createTestAdmin({
      fullName: 'Content Target',
      email: 'content@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const loginA = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super-a@mandal.test', password: 'SuperPassword!123' });
    const tokenA = loginA.body.data.accessToken;

    const loginB = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super-b@mandal.test', password: 'SuperPassword!123' });
    const tokenB = loginB.body.data.accessToken;

    const contentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'content@mandal.test', password: 'ContentPassword!123' });
    const contentAccess = contentLogin.body.data.accessToken;
    const contentCookie = contentLogin.headers['set-cookie'][0];

    // Self-deactivation and self-role-change blocked.
    const selfDeactivate = await request(app)
      .patch(`/api/admins/${superA._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(409);

    const selfDemote = await request(app)
      .patch(`/api/admins/${superA._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ role: 'content_admin' });
    expect(selfDemote.status).toBe(409);

    // Role change revokes active access and refresh tokens.
    const promoteContent = await request(app)
      .patch(`/api/admins/${contentAdmin._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ role: 'events_gallery_admin' });
    expect(promoteContent.status).toBe(200);
    expect(promoteContent.body.data.admin.role.name).toBe('events_gallery_admin');

    const oldAccessAfterRoleChange = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${contentAccess}`);
    expect(oldAccessAfterRoleChange.status).toBe(401);

    const oldRefreshAfterRoleChange = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', contentCookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');
    expect(oldRefreshAfterRoleChange.status).toBe(401);

    // Concurrent HTTP demotion of the two active Super Admins: A demotes B while B demotes A.
    const [demoteBRes, demoteARes] = await Promise.all([
      request(app)
        .patch(`/api/admins/${superB._id}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ role: 'content_admin' }),
      request(app)
        .patch(`/api/admins/${superA._id}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ role: 'content_admin' }),
    ]);

    const demoteStatuses = [demoteBRes.status, demoteARes.status].sort(
      (a, b) => a - b
    );
    expect(demoteStatuses).toEqual([200, 409]);

    const remainingSuper = await Admin.findOne({
      role: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });
    expect(remainingSuper).not.toBeNull();

    // Add a second active Super Admin, then concurrently deactivate both via HTTP.
    const superC = await createTestAdmin({
      fullName: 'Super Admin C',
      email: 'super-c@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const survivingToken =
      remainingSuper._id.toString() === superA._id.toString() ? tokenA : tokenB;
    const loginC = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super-c@mandal.test', password: 'SuperPassword!123' });
    const tokenC = loginC.body.data.accessToken;

    const [deactC, deactSurviving] = await Promise.all([
      request(app)
        .patch(`/api/admins/${superC._id}`)
        .set('Authorization', `Bearer ${survivingToken}`)
        .send({ isActive: false }),
      request(app)
        .patch(`/api/admins/${remainingSuper._id}`)
        .set('Authorization', `Bearer ${tokenC}`)
        .send({ isActive: false }),
    ]);

    const deactStatuses = [deactC.status, deactSurviving.status].sort(
      (a, b) => a - b
    );
    expect(deactStatuses).toEqual([200, 409]);

    const activeSuperCount = await Admin.countDocuments({
      role: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });
    expect(activeSuperCount).toBe(1);
  });

  it('enforces RBAC across /api/admins, /api/roles, /api/activity-logs, and /api/dashboard/summary', async () => {
    const superAdmin = await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    await createTestAdmin({
      email: 'content@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    await createTestAdmin({
      email: 'events@mandal.test',
      password: 'EventsPassword!123',
      roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    const contentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'content@mandal.test', password: 'ContentPassword!123' });
    const contentToken = contentLogin.body.data.accessToken;

    const eventsLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'events@mandal.test', password: 'EventsPassword!123' });
    const eventsToken = eventsLogin.body.data.accessToken;

    // Unauthenticated rejected.
    expect((await request(app).get('/api/admins')).status).toBe(401);
    expect((await request(app).get('/api/roles')).status).toBe(401);
    expect((await request(app).get('/api/activity-logs')).status).toBe(401);
    expect((await request(app).get('/api/dashboard/summary')).status).toBe(401);

    // Non-Super Admins blocked from admins, roles, and activity logs.
    for (const token of [contentToken, eventsToken]) {
      expect(
        (await request(app).get('/api/admins').set('Authorization', `Bearer ${token}`))
          .status
      ).toBe(403);
      expect(
        (await request(app).post('/api/admins').set('Authorization', `Bearer ${token}`).send({
          fullName: 'Hacker',
          email: 'hacker@mandal.test',
          role: 'super_admin',
        })).status
      ).toBe(403);
      expect(
        (await request(app).get('/api/roles').set('Authorization', `Bearer ${token}`))
          .status
      ).toBe(403);
      expect(
        (
          await request(app)
            .get('/api/activity-logs')
            .set('Authorization', `Bearer ${token}`)
        ).status
      ).toBe(403);
    }

    // Roles endpoint is read-only and excludes internal lockVersion.
    const rolesRes = await request(app)
      .get('/api/roles')
      .set('Authorization', `Bearer ${superToken}`);
    expect(rolesRes.status).toBe(200);
    expect(rolesRes.body.data.roles).toHaveLength(3);
    for (const r of rolesRes.body.data.roles) {
      expect(r.lockVersion).toBeUndefined();
    }
    const mutateRolesRes = await request(app)
      .patch(`/api/roles/${roles[SYSTEM_ROLES.CONTENT_ADMIN]._id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ permissions: ['admins:manage'] });
    expect(mutateRolesRes.status).toBe(404);

    // Activity logs filtering, pagination, and secret sanitization.
    await recordActivity({
      actor: superAdmin._id,
      actorEmail: superAdmin.email,
      actorRole: SYSTEM_ROLES.SUPER_ADMIN,
      action: 'custom.audit.check',
      resourceType: 'admin',
      resourceId: superAdmin._id.toString(),
      summary: 'Custom audit verification entry',
      metadata: {
        secret: 'never-visible',
        token: 'never-visible-token',
        safeTag: 'audit-ok',
      },
    });

    const logsRes = await request(app)
      .get(
        `/api/activity-logs?action=custom.audit.check&actor=${superAdmin._id}&page=1&limit=10`
      )
      .set('Authorization', `Bearer ${superToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs).toHaveLength(1);
    expect(logsRes.body.data.logs[0].metadata.secret).toBe('[REDACTED]');
    expect(logsRes.body.data.logs[0].metadata.token).toBe('[REDACTED]');
    expect(logsRes.body.data.logs[0].metadata.safeTag).toBe('audit-ok');
    expect(logsRes.body.meta.pagination.total).toBe(1);

    const invalidDateRange = await request(app)
      .get('/api/activity-logs?fromDate=2026-12-30&toDate=2026-12-01')
      .set('Authorization', `Bearer ${superToken}`);
    expect(invalidDateRange.status).toBe(400);

    // Dashboard summary: real DB counts and strict role scoping.
    const superDash = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${superToken}`);
    expect(superDash.status).toBe(200);
    expect(superDash.body.data.metrics.admins).toEqual({
      total: 3,
      active: 3,
      inactive: 0,
      pendingOnboarding: 0,
      byRole: {
        super_admin: 1,
        content_admin: 1,
        events_gallery_admin: 1,
      },
    });
    expect(superDash.body.data.metrics.roles.total).toBe(3);
    expect(superDash.body.data.metrics.activityLogs.total).toBeGreaterThanOrEqual(4);
    expect(superDash.body.data.metrics.events).toEqual({
      total: 0,
      published: 0,
      upcoming: 0,
    });
    expect(superDash.body.data.metrics.gallery).toEqual({
      albums: 0,
      publishedAlbums: 0,
      images: 0,
    });
    expect(superDash.body.data.unavailableModules).toEqual([]);

    const contentDash = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${contentToken}`);
    expect(contentDash.status).toBe(200);
    expect(contentDash.body.data.metrics.admins).toBeUndefined();
    expect(contentDash.body.data.metrics.activityLogs).toBeUndefined();
    expect(contentDash.body.data.recentActivities).toBeUndefined();
    expect(contentDash.body.data.metrics.presidents).toBeDefined();
    expect(contentDash.body.data.metrics.committee).toBeDefined();
    expect(contentDash.body.data.metrics.announcements).toBeDefined();

    const eventsDash = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${eventsToken}`);
    expect(eventsDash.status).toBe(200);
    expect(eventsDash.body.data.metrics.admins).toBeUndefined();
    expect(eventsDash.body.data.metrics.presidents).toBeUndefined();
    expect(eventsDash.body.data.metrics.announcements).toBeUndefined();
    expect(eventsDash.body.data.metrics.events).toBeDefined();
    expect(eventsDash.body.data.metrics.gallery).toBeDefined();
    expect(eventsDash.body.data.metrics.media).toBeDefined();
    expect(eventsDash.body.data.unavailableModules).toEqual([]);
  });
});
