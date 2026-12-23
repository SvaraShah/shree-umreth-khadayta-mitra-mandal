import nodemailer from 'nodemailer';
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
import { createEnvConfig, parseTrustProxy } from '../config/env.js';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { PasswordResetToken } from '../models/PasswordResetToken.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Role } from '../models/Role.js';
import {
  buildSmtpTransportConfig,
  resetEmailTransporter,
  sendPasswordResetEmail,
  setEmailTransporter,
  SMTP_TIMEOUTS,
} from '../services/emailService.js';
import { assertNotLastActiveSuperAdmin } from '../services/adminGuardService.js';
import { generateOpaqueToken, hashToken } from '../utils/crypto.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { sanitizeMetadata } from '../utils/sanitizeLog.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

const VALID_PROD_ENV = Object.freeze({
  NODE_ENV: 'production',
  TRUST_PROXY: '1',
  CLIENT_URL: 'https://mandal.example.org',
  JWT_ACCESS_SECRET: 'prod-secret-at-least-thirty-two-characters-long-1234',
  SMTP_HOST: 'smtp.example.org',
  SMTP_PORT: '587',
  EMAIL_FROM: 'no-reply@mandal.example.org',
  FRONTEND_RESET_URL: 'https://mandal.example.org/admin/reset-password',
});

describe('Milestone 3.1.1 Security Hardening Regression Suite', () => {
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

  it('commits reset token before SMTP runs and prevents SMTP failure cleanup from clobbering newer or consumed tokens', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const targetAdmin = await createTestAdmin({
      email: 'target@mandal.test',
      password: 'TargetPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    // 1. Verify SMTP delivery runs AFTER DB transaction commits (token & audit already visible outside session).
    let committedInsideSendMail = false;
    let firstRawToken = null;
    setEmailTransporter({
      sendMail: vi.fn(async (mail) => {
        const match = mail.text.match(/token=([^\s]+)/);
        firstRawToken = decodeURIComponent(match[1]);
        const tokenDoc = await PasswordResetToken.findOne({
          tokenHash: hashToken(firstRawToken),
        });
        const auditDoc = await ActivityLog.findOne({
          action: 'admin.password_reset.initiate',
        });
        committedInsideSendMail = Boolean(tokenDoc && auditDoc);
        return { messageId: 'ok-1' };
      }),
    });

    const firstInit = await request(app)
      .post(`/api/admins/${targetAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(firstInit.status).toBe(200);
    expect(committedInsideSendMail).toBe(true);

    // 2. Second reset invalidates the first unused reset token; concurrent failing delivery on
    // a newer request must not invalidate another replacement token.
    let releaseFailingSend;
    const sendEntered = new Promise((resolve) => {
      setEmailTransporter({
        sendMail: vi.fn(
          () =>
            new Promise((_resolve, reject) => {
              resolve();
              releaseFailingSend = () => reject(new Error('SMTP timeout'));
            })
        ),
      });
    });

    const secondInitPromise = request(app)
      .post(`/api/admins/${targetAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`)
      .then((res) => res);

    await sendEntered;

    // First token must already be invalidated by the second initiation commit.
    const firstReuseAttempt = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: firstRawToken, newPassword: 'NewPassword!987' });
    expect(firstReuseAttempt.status).toBe(400);

    // Initiate a third reset that succeeds while the second SMTP send is still in flight.
    let thirdRawToken = null;
    setEmailTransporter({
      sendMail: vi.fn(async (mail) => {
        const match = mail.text.match(/token=([^\s]+)/);
        thirdRawToken = decodeURIComponent(match[1]);
        return { messageId: 'ok-3' };
      }),
    });

    const thirdInit = await request(app)
      .post(`/api/admins/${targetAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(thirdInit.status).toBe(200);

    // Now fail the second in-flight SMTP delivery.
    releaseFailingSend();
    const secondInitRes = await secondInitPromise;
    expect(secondInitRes.status).toBe(502);

    // Failure audit logged without raw tokens or reset URLs.
    const failureAudit = await ActivityLog.findOne({
      action: 'admin.password_reset.delivery_failed',
    });
    expect(failureAudit).not.toBeNull();
    expect(JSON.stringify(failureAudit.toObject())).not.toContain('token=');

    // The newer third token must remain valid and usable!
    const completeThird = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: thirdRawToken, newPassword: 'BrandNewPassword!987' });
    expect(completeThird.status).toBe(200);
  });

  it('prevents concurrent SMTP failure cleanup from overwriting a concurrently consumed token', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const targetAdmin = await createTestAdmin({
      email: 'target@mandal.test',
      password: 'TargetPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    let failSend;
    let inFlightToken;
    const entered = new Promise((resolve) => {
      setEmailTransporter({
        sendMail: vi.fn(
          (mail) =>
            new Promise((_resolve, reject) => {
              const match = mail.text.match(/token=([^\s]+)/);
              inFlightToken = decodeURIComponent(match[1]);
              resolve();
              failSend = () => reject(new Error('SMTP dropped'));
            })
        ),
      });
    });

    const initPromise = request(app)
      .post(`/api/admins/${targetAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`)
      .then((res) => res);
    await entered;

    // Simulate the token already being consumed before failure cleanup runs.
    const consumeRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: inFlightToken, newPassword: 'ConsumedPassword!456' });
    expect(consumeRes.status).toBe(200);

    const consumedRecordBefore = await PasswordResetToken.findOne({
      tokenHash: hashToken(inFlightToken),
    });

    failSend();
    const initRes = await initPromise;
    expect(initRes.status).toBe(502);

    const consumedRecordAfter = await PasswordResetToken.findOne({
      tokenHash: hashToken(inFlightToken),
    });
    expect(consumedRecordAfter.usedAt.getTime()).toBe(
      consumedRecordBefore.usedAt.getTime()
    );
  });

  it('serializes concurrent deactivation of two active Super Admins so one remains active', async () => {
    const superA = await createTestAdmin({
      email: 'super-a@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });
    const superB = await createTestAdmin({
      email: 'super-b@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });

    const deactivateAdmin = (target) =>
      runWithTransaction(async (session) => {
        const freshTarget = await Admin.findById(target._id).session(session);
        await assertNotLastActiveSuperAdmin({
          targetAdmin: freshTarget,
          nextIsActive: false,
          session,
        });
        freshTarget.isActive = false;
        freshTarget.tokenVersion += 1;
        await freshTarget.save({ session });
      });

    const results = await Promise.allSettled([
      deactivateAdmin(superA),
      deactivateAdmin(superB),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.statusCode).toBe(409);

    const remainingActiveSupers = await Admin.countDocuments({
      role: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });
    expect(remainingActiveSupers).toBe(1);
  });

  it('serializes concurrent demotion of two active Super Admins so one remains active', async () => {
    const superA = await createTestAdmin({
      email: 'demote-a@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });
    const superB = await createTestAdmin({
      email: 'demote-b@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });
    const contentRoleId = roles[SYSTEM_ROLES.CONTENT_ADMIN]._id;

    const demoteAdmin = (target) =>
      runWithTransaction(async (session) => {
        const freshTarget = await Admin.findById(target._id).session(session);
        await assertNotLastActiveSuperAdmin({
          targetAdmin: freshTarget,
          nextRoleId: contentRoleId,
          session,
        });
        freshTarget.role = contentRoleId;
        freshTarget.tokenVersion += 1;
        await freshTarget.save({ session });
      });

    const results = await Promise.allSettled([
      demoteAdmin(superA),
      demoteAdmin(superB),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.statusCode).toBe(409);
    expect(rejected[0].reason.message).toContain('last active Super Admin');

    const remainingSuperAdmins = await Admin.countDocuments({
      role: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      isActive: true,
    });
    const demotedContentAdmins = await Admin.countDocuments({
      role: contentRoleId,
      isActive: true,
    });
    expect(remainingSuperAdmins).toBe(1);
    expect(demotedContentAdmins).toBe(1);
  });

  it('preserves original SMTP error across cleanup success, audit failure, and token invalidation failure', async () => {
    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const targetA = await createTestAdmin({
      email: 'target-a@mandal.test',
      password: 'TargetPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    const targetB = await createTestAdmin({
      email: 'target-b@mandal.test',
      password: 'TargetPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    const targetC = await createTestAdmin({
      email: 'target-c@mandal.test',
      password: 'TargetPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const superLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'super@mandal.test', password: 'SuperPassword!123' });
    const superToken = superLogin.body.data.accessToken;

    setEmailTransporter({
      sendMail: vi.fn().mockRejectedValue(new Error('SMTP connection refused')),
    });

    // 1. SMTP failure with successful cleanup and accurate audit metadata.
    const resA = await request(app)
      .post(`/api/admins/${targetA._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(resA.status).toBe(502);
    expect(resA.body.message).toBe('Failed to deliver password reset email via SMTP.');

    const activeTokensA = await PasswordResetToken.countDocuments({
      admin: targetA._id,
      usedAt: null,
    });
    expect(activeTokensA).toBe(0);

    const failureAuditA = await ActivityLog.findOne({
      action: 'admin.password_reset.delivery_failed',
      resourceId: targetA._id.toString(),
    });
    expect(failureAuditA.metadata.correlationId).toBeTypeOf('string');
    expect(failureAuditA.metadata.cleanupSucceeded).toBe(true);
    expect(failureAuditA.metadata.cleanupStatus).toBe('invalidated');
    expect(failureAuditA.metadata.deliveryStatusCode).toBe(502);
    expect(failureAuditA.metadata.deliveryErrorCategory).toBe(
      'smtp_delivery_error'
    );

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    // 2. SMTP failure when failure audit logging fails: original 502 error preserved,
    // token invalidated, and raw DB error/URI never written to logs.
    const sensitiveAuditError = new Error(
      'mongodb+srv://auditUser:superSecretDbPass999@cluster0.mongodb.net/mandal?authSource=admin'
    );
    sensitiveAuditError.name = 'MongoNetworkError';
    const originalCreate = ActivityLog.create.bind(ActivityLog);
    const auditSpy = vi
      .spyOn(ActivityLog, 'create')
      .mockImplementation(async (doc, options) => {
        if (!Array.isArray(doc) && doc?.action === 'admin.password_reset.delivery_failed') {
          throw sensitiveAuditError;
        }
        return originalCreate(doc, options);
      });

    const resB = await request(app)
      .post(`/api/admins/${targetB._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(resB.status).toBe(502);
    expect(resB.body.message).toBe('Failed to deliver password reset email via SMTP.');

    const activeTokensB = await PasswordResetToken.countDocuments({
      admin: targetB._id,
      usedAt: null,
    });
    expect(activeTokensB).toBe(0);

    const auditLogCalls = consoleErrorSpy.mock.calls.filter(
      (call) => call[0] === '[Auth] Password reset audit failure'
    );
    expect(auditLogCalls).toHaveLength(1);
    expect(auditLogCalls[0][1]).toEqual(
      expect.objectContaining({
        correlationId: expect.any(String),
        operation: 'password_reset_delivery_failure_audit',
        errorCategory: 'database_network_error',
        targetAdminId: targetB._id.toString(),
      })
    );
    expect(JSON.stringify(consoleErrorSpy.mock.calls)).not.toContain(
      'superSecretDbPass999'
    );
    expect(JSON.stringify(consoleErrorSpy.mock.calls)).not.toContain(
      'mongodb+srv://'
    );
    auditSpy.mockRestore();

    // 3. SMTP failure when token invalidation fails: original 502 error preserved,
    // audit reports failed invalidation, and raw DB/token/credential error never logged.
    const sensitiveCleanupError = new Error(
      'Failed write on mongodb+srv://db:secretPass!@host token=rawTok123 Authorization: Bearer jwt.part.sig'
    );
    sensitiveCleanupError.name = 'MongoServerError';
    const invalidationSpy = vi
      .spyOn(PasswordResetToken, 'findOneAndUpdate')
      .mockRejectedValueOnce(sensitiveCleanupError);

    const resC = await request(app)
      .post(`/api/admins/${targetC._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(resC.status).toBe(502);
    expect(resC.body.message).toBe('Failed to deliver password reset email via SMTP.');

    const cleanupLogCalls = consoleErrorSpy.mock.calls.filter(
      (call) => call[0] === '[Auth] Password reset cleanup failure'
    );
    expect(cleanupLogCalls).toHaveLength(1);
    expect(cleanupLogCalls[0][1]).toEqual(
      expect.objectContaining({
        correlationId: expect.any(String),
        operation: 'password_reset_token_invalidation',
        errorCategory: 'database_server_error',
        targetAdminId: targetC._id.toString(),
      })
    );
    const serializedConsole = JSON.stringify(consoleErrorSpy.mock.calls);
    expect(serializedConsole).not.toContain('secretPass!');
    expect(serializedConsole).not.toContain('rawTok123');
    expect(serializedConsole).not.toContain('Bearer');
    expect(serializedConsole).not.toContain('mongodb+srv://');

    const failureAuditC = await ActivityLog.findOne({
      action: 'admin.password_reset.delivery_failed',
      resourceId: targetC._id.toString(),
    });
    expect(failureAuditC).not.toBeNull();
    expect(failureAuditC.metadata.correlationId).toBe(
      cleanupLogCalls[0][1].correlationId
    );
    expect(failureAuditC.metadata.cleanupSucceeded).toBe(false);
    expect(failureAuditC.metadata.cleanupStatus).toBe('failed');
    expect(failureAuditC.metadata.cleanupOperation).toBe(
      'password_reset_token_invalidation'
    );
    expect(failureAuditC.metadata.cleanupErrorCategory).toBe(
      'database_server_error'
    );
    expect(failureAuditC.metadata.deliveryErrorCategory).toBe(
      'smtp_delivery_error'
    );
    expect(JSON.stringify(failureAuditC.toObject())).not.toContain('secretPass!');
    expect(JSON.stringify(failureAuditC.toObject())).not.toContain('rawTok123');
    invalidationSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  it('validates TRUST_PROXY and CLIENT_URL across dev and production configs and resists X-Forwarded-For spoofing', async () => {
    expect(parseTrustProxy(undefined, false)).toBe(false);
    expect(parseTrustProxy('false', false)).toBe(false);
    expect(parseTrustProxy('0', false)).toBe(false);
    expect(parseTrustProxy('1', false)).toBe(1);
    expect(parseTrustProxy('2', true)).toBe(2);

    expect(() => parseTrustProxy('true', false)).toThrow();
    expect(() => parseTrustProxy(true, true)).toThrow();
    expect(() => parseTrustProxy(undefined, true)).toThrow();
    expect(() => parseTrustProxy('-1', false)).toThrow();
    expect(() => parseTrustProxy('1.5', false)).toThrow();
    expect(() => parseTrustProxy('loopback', false)).toThrow();

    expect(() =>
      createEnvConfig({ ...VALID_PROD_ENV, CLIENT_URL: '' })
    ).toThrow('CLIENT_URL');

    const shortSecret = 'too-short-secret-value-999';
    let caughtJwtError;
    try {
      createEnvConfig({ ...VALID_PROD_ENV, JWT_ACCESS_SECRET: shortSecret });
    } catch (err) {
      caughtJwtError = err;
    }
    expect(caughtJwtError).toBeInstanceOf(Error);
    expect(caughtJwtError.message).toContain('JWT_ACCESS_SECRET');
    expect(caughtJwtError.message).not.toContain(shortSecret);

    expect(() =>
      createEnvConfig({ ...VALID_PROD_ENV, SMTP_HOST: '' })
    ).toThrow('SMTP_HOST');

    expect(() =>
      createEnvConfig({ ...VALID_PROD_ENV, EMAIL_FROM: 'not-an-email' })
    ).toThrow('EMAIL_FROM');

    expect(() =>
      createEnvConfig({ ...VALID_PROD_ENV, SMTP_PORT: '70000' })
    ).toThrow('SMTP_PORT');

    const leakedSmtpPass = 'super-secret-smtp-password-do-not-leak';
    let caughtSmtpAuthError;
    try {
      createEnvConfig({ ...VALID_PROD_ENV, SMTP_PASS: leakedSmtpPass });
    } catch (err) {
      caughtSmtpAuthError = err;
    }
    expect(caughtSmtpAuthError).toBeInstanceOf(Error);
    expect(caughtSmtpAuthError.message).toContain('SMTP_USER');
    expect(caughtSmtpAuthError.message).not.toContain(leakedSmtpPass);

    expect(() =>
      createEnvConfig({ ...VALID_PROD_ENV, FRONTEND_RESET_URL: '' })
    ).toThrow('FRONTEND_RESET_URL');

    // Non-production development mode remains usable without production secrets.
    const devConfig = createEnvConfig({ NODE_ENV: 'development' });
    expect(devConfig.trustProxy).toBe(false);
    expect(devConfig.clientOrigins).toEqual(['http://localhost:5173']);

    const prodConfig = createEnvConfig({
      ...VALID_PROD_ENV,
      CLIENT_URL: 'https://mandal.example.org/',
    });
    expect(prodConfig.trustProxy).toBe(1);
    expect(prodConfig.clientOrigins).toEqual(['https://mandal.example.org']);

    // Verify X-Forwarded-For spoofing cannot bypass login rate limit when trustProxy is false.
    await createTestAdmin({
      email: 'spoof@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    for (let i = 0; i < 5; i += 1) {
      const attempt = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${i + 10}`)
        .send({ email: 'spoof@mandal.test', password: 'WrongPassword!123' });
      expect(attempt.status).toBe(401);
    }

    const blockedAttempt = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.99')
      .send({ email: 'spoof@mandal.test', password: 'WrongPassword!123' });
    expect(blockedAttempt.status).toBe(429);
  });

  it('redacts expanded secret keys, embedded tokens, and query strings without mutating inputs or breaking safe keys', () => {
    const original = {
      Password: 'secret-value',
      userPwd: 'secret-pwd',
      passwd: 'secret-passwd',
      jwtPayload: 'abc',
      authHeader: 'header-val',
      csrfToken: 'csrf-val',
      sessionId: 'sess-123',
      emailOtp: '482910',
      hashSalt: 'salt-xyz',
      signature: 'sig-123',
      resetUrl: 'https://mandal.org/admin/reset-password?token=topsecret',
      resetLink: 'https://mandal.org/reset?token=secret2',
      smtpPass: 'smtp-secret',
      apiKey: 'key-123',
      privateKey: 'priv-123',
      credentials: { user: 'u', pass: 'p' },
      sessionsRevoked: true,
      safeField: 'community-update',
      nestedArray: [
        'Header Bearer mySecretBearerToken123',
        'Invalid JWT eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3OCJ9.sig123456',
        'https://mandal.org/callback?token=rawSecret&access_token=jwtPart&page=2',
      ],
    };
    const snapshot = JSON.stringify(original);

    const sanitized = sanitizeMetadata(original);

    expect(JSON.stringify(original)).toBe(snapshot);
    expect(sanitized.Password).toBe('[REDACTED]');
    expect(sanitized.userPwd).toBe('[REDACTED]');
    expect(sanitized.passwd).toBe('[REDACTED]');
    expect(sanitized.jwtPayload).toBe('[REDACTED]');
    expect(sanitized.authHeader).toBe('[REDACTED]');
    expect(sanitized.csrfToken).toBe('[REDACTED]');
    expect(sanitized.sessionId).toBe('[REDACTED]');
    expect(sanitized.emailOtp).toBe('[REDACTED]');
    expect(sanitized.hashSalt).toBe('[REDACTED]');
    expect(sanitized.signature).toBe('[REDACTED]');
    expect(sanitized.resetUrl).toBe('[REDACTED]');
    expect(sanitized.resetLink).toBe('[REDACTED]');
    expect(sanitized.smtpPass).toBe('[REDACTED]');
    expect(sanitized.apiKey).toBe('[REDACTED]');
    expect(sanitized.privateKey).toBe('[REDACTED]');
    expect(sanitized.credentials).toBe('[REDACTED]');

    expect(sanitized.sessionsRevoked).toBe(true);
    expect(sanitized.safeField).toBe('community-update');

    expect(sanitized.nestedArray[0]).toBe('Header Bearer [REDACTED]');
    expect(sanitized.nestedArray[1]).toBe('Invalid JWT [REDACTED]');
    expect(sanitized.nestedArray[2]).toBe(
      'https://mandal.org/callback?token=[REDACTED]&access_token=[REDACTED]&page=2'
    );
  });

  it('enforces CSRF malformed Referer, missing production Origin/Referer, Referer fallback, and logout Origin checks', async () => {
    await createTestAdmin({
      email: 'csrf@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'csrf@mandal.test', password: 'ValidPassword!123' });
    const cookie = loginRes.headers['set-cookie'][0];

    // Malformed Referer rejected even in test/development.
    const malformedDev = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Referer', 'not a valid url');
    expect(malformedDev.status).toBe(403);

    // Disallowed Origin on /logout rejected.
    const badLogoutOrigin = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'https://attacker.example.com');
    expect(badLogoutOrigin.status).toBe(403);

    // Production app enforcing Origin/Referer presence and exact allowlist.
    const prodEnv = createEnvConfig(VALID_PROD_ENV);
    const prodApp = createIsolatedApp({ envConfig: prodEnv });

    const missingProdOrigin = await request(prodApp)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(missingProdOrigin.status).toBe(403);

    const malformedProdReferer = await request(prodApp)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Referer', 'javascript:alert(1)');
    expect(malformedProdReferer.status).toBe(403);

    // Valid Referer fallback accepted when Origin is absent.
    const validRefererRefresh = await request(prodApp)
      .post('/api/auth/refresh')
      .set('Cookie', cookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Referer', 'https://mandal.example.org/admin/dashboard');
    expect(validRefererRefresh.status).toBe(200);
  });

  it('uses 64-byte opaque refresh tokens, 32-byte reset tokens, and configures SMTP timeouts', async () => {
    const refreshTok = generateOpaqueToken();
    const resetTok = generateOpaqueToken(32);
    expect(refreshTok.length).toBe(86);
    expect(resetTok.length).toBe(43);

    await createTestAdmin({
      email: 'entropy@mandal.test',
      password: 'ValidPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'entropy@mandal.test', password: 'ValidPassword!123' });
    const rawCookieToken = decodeURIComponent(
      loginRes.headers['set-cookie'][0].split(';')[0].split('=')[1]
    );
    expect(rawCookieToken.length).toBe(86);

    const stored = await RefreshToken.find({});
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).toBe(hashToken(rawCookieToken));

    const smtpConfig = buildSmtpTransportConfig();
    expect(smtpConfig.connectionTimeout).toBe(10000);
    expect(smtpConfig.greetingTimeout).toBe(10000);
    expect(smtpConfig.socketTimeout).toBe(15000);
    expect(SMTP_TIMEOUTS).toEqual({
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    const spySendMail = vi.fn().mockResolvedValue({ messageId: 'spy-id' });
    const transportSpy = vi
      .spyOn(nodemailer, 'createTransport')
      .mockReturnValue({ sendMail: spySendMail });

    await sendPasswordResetEmail({
      toEmail: 'entropy@mandal.test',
      fullName: 'Entropy Tester',
      resetUrl: 'https://mandal.example.org/admin/reset-password?token=abc',
      expiresInMinutes: 30,
    });

    expect(transportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      })
    );
  });

  it('validates :id params, enforces middleware order, rate-limits admin password reset, and enforces refresh limiter', async () => {
    setEmailTransporter({
      sendMail: vi.fn().mockResolvedValue({ messageId: 'ok' }),
    });

    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'SuperPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const contentAdmin = await createTestAdmin({
      email: 'content@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });
    const eventsAdmin = await createTestAdmin({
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

    // Ordering: unauth + malformed ID -> 401; non-super + malformed ID -> 403; super + malformed ID -> 400.
    const unauthMalformed = await request(app).post(
      '/api/admins/not-an-object-id/reset-password'
    );
    expect(unauthMalformed.status).toBe(401);

    const forbiddenMalformed = await request(app)
      .post('/api/admins/not-an-object-id/reset-password')
      .set('Authorization', `Bearer ${contentToken}`);
    expect(forbiddenMalformed.status).toBe(403);

    const superMalformed = await request(app)
      .post('/api/admins/not-an-object-id/reset-password')
      .set('Authorization', `Bearer ${superToken}`);
    expect(superMalformed.status).toBe(400);
    expect(superMalformed.body.success).toBe(false);
    expect(superMalformed.body.details?.[0]?.field).toBe('id');

    // Rate limit per (IP + targetId): 5 allowed, 6th returns 429; other target ID unaffected.
    for (let i = 0; i < 5; i += 1) {
      const okRes = await request(app)
        .post(`/api/admins/${contentAdmin._id}/reset-password`)
        .set('Authorization', `Bearer ${superToken}`);
      expect(okRes.status).toBe(200);
    }

    const sixthRes = await request(app)
      .post(`/api/admins/${contentAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(sixthRes.status).toBe(429);

    const otherTargetRes = await request(app)
      .post(`/api/admins/${eventsAdmin._id}/reset-password`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(otherTargetRes.status).toBe(200);

    // Refresh limiter returns 429 after 30 attempts.
    let currentCookie = superLogin.headers['set-cookie'][0];
    for (let i = 0; i < 30; i += 1) {
      const r = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', currentCookie)
        .set('X-Requested-With', 'XMLHttpRequest')
        .set('Origin', 'http://localhost:5173');
      expect(r.status).toBe(200);
      currentCookie = r.headers['set-cookie'][0];
    }
    const thirtyFirstRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', currentCookie)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');
    expect(thirtyFirstRefresh.status).toBe(429);
  });

  it('reflects live DB permission changes on existing JWTs and enforces strict Zod + password policies', async () => {
    await createTestAdmin({
      email: 'content@mandal.test',
      password: 'ContentPassword!123',
      roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'content@mandal.test', password: 'ContentPassword!123' });
    const accessToken = loginRes.body.data.accessToken;

    // Mutate Role permissions in DB without issuing a new JWT.
    await Role.findByIdAndUpdate(roles[SYSTEM_ROLES.CONTENT_ADMIN]._id, {
      $set: { permissions: ['dashboard:view', 'pages:read'] },
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.admin.role.permissions).toEqual([
      'dashboard:view',
      'pages:read',
    ]);

    // Unknown Zod fields (.strict()) rejected.
    const unknownLoginField = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'content@mandal.test',
        password: 'ContentPassword!123',
        role: 'super_admin',
      });
    expect(unknownLoginField.status).toBe(400);

    // Weak password rejected on change-password and reset-password.
    const weakChange = await request(app)
      .patch('/api/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        currentPassword: 'ContentPassword!123',
        newPassword: 'weak',
      });
    expect(weakChange.status).toBe(400);

    const weakReset = await request(app)
      .post('/api/auth/reset-password')
      .send({
        token: 'a'.repeat(40),
        newPassword: 'password123',
      });
    expect(weakReset.status).toBe(400);
  });
});
