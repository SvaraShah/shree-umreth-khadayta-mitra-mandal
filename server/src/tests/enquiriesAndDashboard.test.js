import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { computeEnquirySubmissionHash, Enquiry } from '../models/Enquiry.js';
import { EnquirySubmissionLock } from '../models/EnquirySubmissionLock.js';
import { Page } from '../models/Page.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Role } from '../models/Role.js';
import { Setting } from '../models/Setting.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function awaitBarrier(promise, label, timeoutMs = 4000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_res, rej) => {
      timer = setTimeout(() => {
        rej(new Error(`Timed out waiting for barrier: ${label}`));
      }, timeoutMs);
    }),
  ]).finally(() => clearTimeout(timer));
}

function createStandaloneSessionMock() {
  return {
    withTransaction: async () => {
      const err = new Error(
        'Transaction numbers are only allowed on a replica set'
      );
      err.code = 20;
      throw err;
    },
    endSession: async () => {},
  };
}

async function loginAs(app, email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.data.accessToken;
}

describe('Milestone 3.2B.4 Contact Enquiries API & Dashboard Permission Isolation', () => {
  let roles;

  beforeAll(async () => {
    await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    roles = await resetTestDatabase();
  });

  describe('POST /api/enquiries (Public submission, rate limit & concurrent duplicate lock)', () => {
    it('submits valid enquiry with minimal receipt, strict validation, no PII/hash leaks, and IP rate limit', async () => {
      const app = createIsolatedApp();

      // Reject unknown/privileged fields, short message, invalid phone, and control characters.
      const privilegedReject = await request(app).post('/api/enquiries').send({
        fullName: 'Asha Patel',
        email: 'asha@example.org',
        subject: 'Membership query',
        message: 'Could you please share official timings for the Mandal office?',
        status: 'resolved',
      });
      expect(privilegedReject.status).toBe(400);

      const badPhoneReject = await request(app).post('/api/enquiries').send({
        fullName: 'Asha Patel',
        email: 'asha@example.org',
        phone: '123',
        subject: 'Timing inquiry',
        message: 'Please share verified office timings for community visitors.',
      });
      expect(badPhoneReject.status).toBe(400);

      const controlCharReject = await request(app).post('/api/enquiries').send({
        fullName: 'Asha\u0000Patel',
        email: 'asha@example.org',
        subject: 'Timing inquiry',
        message: 'Please share verified office timings for community visitors.',
      });
      expect(controlCharReject.status).toBe(400);

      // Valid submission succeeds without auth/CSRF headers and never exposes internal fields.
      const validPayload = {
        fullName: 'Asha Patel',
        email: 'Asha@Example.org',
        phone: '+91 98765 43210',
        subject: 'Annual gathering schedule',
        message: 'Could you kindly share verified details about upcoming gatherings?',
      };
      const createRes = await request(app).post('/api/enquiries').send(validPayload);
      expect(createRes.status).toBe(201);
      expect(createRes.body.data.enquiry).toEqual({
        id: expect.any(String),
        status: 'new',
        submittedAt: expect.any(String),
      });
      expect(createRes.body.data.enquiry.submissionHash).toBeUndefined();
      expect(createRes.body.data.enquiry.ipAddress).toBeUndefined();
      expect(createRes.body.data.enquiry.adminNotes).toBeUndefined();

      // Persisted DB doc has hashed submissionHash and ipAddress stored privately.
      const persisted = await Enquiry.findById(createRes.body.data.enquiry.id).select(
        '+submissionHash +ipAddress'
      );
      expect(persisted.email).toBe('asha@example.org');
      expect(persisted.submissionHash).toMatch(/^[a-f0-9]{64}$/);
      expect(persisted.ipAddress).toBeTruthy();
      expect(persisted.toJSON().submissionHash).toBeUndefined();
      expect(persisted.toJSON().ipAddress).toBeUndefined();

      // ActivityLog recorded transactionally without storing raw message body.
      const audit = await ActivityLog.findOne({
        action: 'enquiry.submit',
        resourceId: persisted._id.toString(),
      });
      expect(audit).not.toBeNull();
      expect(audit.summary).not.toContain(validPayload.message);
      expect(JSON.stringify(audit.metadata)).not.toContain(validPayload.message);

      // Exact duplicate within 5 minutes returns 409 Conflict.
      const duplicateRes = await request(app).post('/api/enquiries').send(validPayload);
      expect(duplicateRes.status).toBe(409);

      // Distinct messages succeed until the 5/hour/IP rate limit trips on the 6th request
      // (earlier 201 + 409 consumed 2 slots; 400 validation errors happen after rate limiter
      // and consumed 3 slots, so a fresh isolated app verifies exact 5->429 counting).
      const rateApp = createIsolatedApp();
      for (let i = 1; i <= 5; i += 1) {
        const okRes = await request(rateApp).post('/api/enquiries').send({
          fullName: `Visitor ${i}`,
          email: `visitor${i}@example.org`,
          subject: `Unique Question ${i}`,
          message: `This is distinct enquiry number ${i} with enough characters.`,
        });
        expect(okRes.status).toBe(201);
      }

      const rateLimitedRes = await request(rateApp).post('/api/enquiries').send({
        fullName: 'Visitor 6',
        email: 'visitor6@example.org',
        subject: 'Sixth enquiry',
        message: 'This sixth request within one hour should be rate limited.',
      });
      expect(rateLimitedRes.status).toBe(429);
    });

    it('serializes concurrent identical submissions on MongoMemoryReplSet, verifies E11000 cleanly, handles expired locks & TTL races, and rolls back on ActivityLog failure', async () => {
      const app = createIsolatedApp();

      // 1. Concurrent identical submissions on a cold start (zero existing lock/enquiry).
      const concurrentPayload = {
        fullName: 'Concurrent Sender',
        email: 'concurrent@example.org',
        subject: 'Concurrent Duplicate Check',
        message: 'Testing simultaneous identical submissions under MongoMemoryReplSet.',
      };
      const [r1, r2] = await Promise.all([
        request(app).post('/api/enquiries').send(concurrentPayload),
        request(app).post('/api/enquiries').send(concurrentPayload),
      ]);
      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const submissionHash = computeEnquirySubmissionHash(concurrentPayload);
      expect(await Enquiry.countDocuments({ submissionHash })).toBe(1);
      expect(await EnquirySubmissionLock.countDocuments({ submissionHash })).toBe(1);

      // 2. Five-minute boundary + expired lock reuse + concurrent post-expiry submissions.
      const windowPayload = {
        fullName: 'Window Tester',
        email: 'window@example.org',
        subject: 'Exact Five Minute Window',
        message: 'Testing 4m50s rejection versus 5m02s allowed resubmission.',
      };
      const windowHash = computeEnquirySubmissionHash(windowPayload);
      const fourMinFiftySecAgo = new Date(Date.now() - (4 * 60 + 50) * 1000);
      await Enquiry.create({
        ...windowPayload,
        submissionHash: windowHash,
        createdAt: fourMinFiftySecAgo,
        updatedAt: fourMinFiftySecAgo,
      });
      await EnquirySubmissionLock.create({
        submissionHash: windowHash,
        lastSubmittedAt: fourMinFiftySecAgo,
        lockVersion: 1,
      });

      const stillWithinWindow = await request(app)
        .post('/api/enquiries')
        .send(windowPayload);
      expect(stillWithinWindow.status).toBe(409);

      // Move enquiry & lock timestamp past 5m (5m 02s ago); collection.updateMany updates
      // Mongoose's immutable createdAt timestamp directly so the sliding window can be tested.
      const fiveMinTwoSecAgo = new Date(Date.now() - (5 * 60 + 2) * 1000);
      await Enquiry.collection.updateMany(
        { submissionHash: windowHash },
        { $set: { createdAt: fiveMinTwoSecAgo } }
      );
      await EnquirySubmissionLock.updateOne(
        { submissionHash: windowHash },
        { $set: { lastSubmittedAt: fiveMinTwoSecAgo } }
      );

      // Two simultaneous requests right after expiry must reuse the existing lock safely:
      // exactly one commits and one fails with 409.
      const [postExpiry1, postExpiry2] = await Promise.all([
        request(app).post('/api/enquiries').send(windowPayload),
        request(app).post('/api/enquiries').send(windowPayload),
      ]);
      expect([postExpiry1.status, postExpiry2.status].sort((a, b) => a - b)).toEqual([
        201, 409,
      ]);
      expect(await Enquiry.countDocuments({ submissionHash: windowHash })).toBe(2);

      // 3. Real E11000 on lock creation NEVER blindly assumes an enquiry was submitted.
      const e11000App = createIsolatedApp();

      // 3a. Deterministic E11000 with an actually committed duplicate Enquiry -> 409 Conflict.
      const realDupPayload = {
        fullName: 'Real E11000 Duplicate',
        email: 'e11000-real-dup@example.org',
        subject: 'Genuine DuplicateKey Committed',
        message: 'Pauses second request before create while first commits lock and enquiry.',
      };
      const realDupHash = computeEnquirySubmissionHash(realDupPayload);
      const enteredDupCreate = createDeferred();
      const allowDupCreate = createDeferred();
      const origLockCreate = EnquirySubmissionLock.create.bind(
        EnquirySubmissionLock
      );
      let lockCreateCalls = 0;
      const lockCreateSpy = vi
        .spyOn(EnquirySubmissionLock, 'create')
        .mockImplementation(async (docs, opts) => {
          const doc = Array.isArray(docs) ? docs[0] : docs;
          if (doc?.submissionHash === realDupHash) {
            lockCreateCalls += 1;
            if (lockCreateCalls === 1) {
              enteredDupCreate.resolve();
              await allowDupCreate.promise;
            }
          }
          return origLockCreate(docs, opts);
        });

      const reqDelayedDup = request(e11000App)
        .post('/api/enquiries')
        .send(realDupPayload)
        .then((res) => res);
      await awaitBarrier(enteredDupCreate.promise, 'enteredDupCreate');

      const reqWinner = await request(e11000App)
        .post('/api/enquiries')
        .send(realDupPayload);
      expect(reqWinner.status).toBe(201);

      allowDupCreate.resolve();
      const delayedDupRes = await reqDelayedDup;
      expect(delayedDupRes.status).toBe(409);
      expect(await Enquiry.countDocuments({ submissionHash: realDupHash })).toBe(1);
      lockCreateSpy.mockRestore();

      // 3b. Deterministic E11000 when an orphaned lock was committed with ZERO Enquiry -> retries & succeeds (201).
      const orphanE11000Payload = {
        fullName: 'Orphan E11000 Recovery',
        email: 'orphan-e11000@example.org',
        subject: 'Genuine DuplicateKey Orphaned Lock',
        message: 'Verifies E11000 retries and checks Enquiries table before rejecting.',
      };
      const orphanE11000Hash = computeEnquirySubmissionHash(orphanE11000Payload);
      const enteredOrphanCreate = createDeferred();
      const allowOrphanCreate = createDeferred();
      let orphanCalls = 0;
      const orphanSpy = vi
        .spyOn(EnquirySubmissionLock, 'create')
        .mockImplementation(async (docs, opts) => {
          const doc = Array.isArray(docs) ? docs[0] : docs;
          if (doc?.submissionHash === orphanE11000Hash) {
            orphanCalls += 1;
            if (orphanCalls === 1) {
              enteredOrphanCreate.resolve();
              await allowOrphanCreate.promise;
            }
          }
          return origLockCreate(docs, opts);
        });

      const reqOrphanRace = request(e11000App)
        .post('/api/enquiries')
        .send(orphanE11000Payload)
        .then((res) => res);
      await awaitBarrier(enteredOrphanCreate.promise, 'enteredOrphanCreate');

      // Commit orphaned lock out-of-band WITHOUT any committed Enquiry document.
      await origLockCreate({
        submissionHash: orphanE11000Hash,
        lastSubmittedAt: new Date(),
        lockVersion: 1,
      });
      allowOrphanCreate.resolve();

      const orphanRaceRes = await reqOrphanRace;
      expect(orphanRaceRes.status).toBe(201);
      expect(await Enquiry.countDocuments({ submissionHash: orphanE11000Hash })).toBe(
        1
      );
      orphanSpy.mockRestore();

      // 4. TTL deletion race between findOne and findOneAndUpdate recovers cleanly.
      const ttlPayload = {
        fullName: 'TTL Race Tester',
        email: 'ttl@example.org',
        subject: 'TTL Sweep Race',
        message: 'Simulating TTL deleting expired lock mid-transaction before lock write.',
      };
      const ttlHash = computeEnquirySubmissionHash(ttlPayload);
      await EnquirySubmissionLock.create({
        submissionHash: ttlHash,
        lastSubmittedAt: new Date(Date.now() - 10 * 60 * 1000),
        lockVersion: 1,
      });
      const realFindOneAndUpdate =
        EnquirySubmissionLock.findOneAndUpdate.bind(EnquirySubmissionLock);
      vi.spyOn(EnquirySubmissionLock, 'findOneAndUpdate').mockImplementationOnce(
        async (filter, ...rest) => {
          await EnquirySubmissionLock.deleteOne(filter);
          return realFindOneAndUpdate(filter, ...rest);
        }
      );
      const ttlRecoveredRes = await request(e11000App)
        .post('/api/enquiries')
        .send(ttlPayload);
      expect(ttlRecoveredRes.status).toBe(201);
      expect(await Enquiry.countDocuments({ submissionHash: ttlHash })).toBe(1);

      // 5. ActivityLog failure inside transaction rolls back Enquiry and lock cleanly.
      const rollbackPayload = {
        fullName: 'Rollback Tester',
        email: 'rollback@example.org',
        subject: 'Transactional Audit Rollback',
        message: 'Ensuring failed ActivityLog rolls back newly submitted enquiries.',
      };
      const rollbackHash = computeEnquirySubmissionHash(rollbackPayload);
      vi.spyOn(ActivityLog, 'create').mockRejectedValueOnce(
        new Error('Simulated audit log write failure')
      );
      const failedAuditRes = await request(e11000App)
        .post('/api/enquiries')
        .send(rollbackPayload);
      expect(failedAuditRes.status).toBe(500);
      expect(await Enquiry.countDocuments({ submissionHash: rollbackHash })).toBe(0);

      // 6. Standalone fallback mode prevents concurrent requests from clearing an active in-flight lock.
      const standaloneApp = createIsolatedApp();
      const startSessionSpy = vi
        .spyOn(mongoose, 'startSession')
        .mockImplementation(async () => createStandaloneSessionMock());

      const standalonePayload = {
        fullName: 'Standalone Race Sender',
        email: 'standalone-race@example.org',
        subject: 'Standalone Lease Guard',
        message: 'Verifying concurrent fallback requests never clear in-flight lease.',
      };
      const standaloneHash = computeEnquirySubmissionHash(standalonePayload);
      const enteredStandaloneEnquiryCreate = createDeferred();
      const allowStandaloneEnquiryCreate = createDeferred();
      const origEnquiryCreate = Enquiry.create.bind(Enquiry);
      const enquiryCreateSpy = vi
        .spyOn(Enquiry, 'create')
        .mockImplementationOnce(async (docs, opts) => {
          enteredStandaloneEnquiryCreate.resolve();
          await allowStandaloneEnquiryCreate.promise;
          return origEnquiryCreate(docs, opts);
        });

      const standaloneReqA = request(standaloneApp)
        .post('/api/enquiries')
        .send(standalonePayload)
        .then((res) => res);
      await awaitBarrier(
        enteredStandaloneEnquiryCreate.promise,
        'enteredStandaloneEnquiryCreate'
      );

      const inFlightLock = await EnquirySubmissionLock.findOne({
        submissionHash: standaloneHash,
      });
      expect(inFlightLock.lastSubmittedAt).toBeNull();
      expect(inFlightLock.pendingToken).toBeTruthy();

      const standaloneReqBPromise = request(standaloneApp)
        .post('/api/enquiries')
        .send(standalonePayload)
        .then((res) => res);

      await new Promise((resolve) => {
        setTimeout(resolve, 75);
      });
      allowStandaloneEnquiryCreate.resolve();

      const [standaloneResA, standaloneResB] = await Promise.all([
        standaloneReqA,
        standaloneReqBPromise,
      ]);
      expect(
        [standaloneResA.status, standaloneResB.status].sort((a, b) => a - b)
      ).toEqual([201, 409]);
      expect(await Enquiry.countDocuments({ submissionHash: standaloneHash })).toBe(
        1
      );
      const settledLock = await EnquirySubmissionLock.findOne({
        submissionHash: standaloneHash,
      });
      expect(settledLock.lastSubmittedAt).not.toBeNull();
      expect(settledLock.pendingToken).toBeNull();
      expect(settledLock.pendingExpiresAt).toBeNull();

      enquiryCreateSpy.mockRestore();
      startSessionSpy.mockRestore();
    });
  });

  describe('Admin Enquiries Management (/api/enquiries) & Assignment Serialization', () => {
    it('enforces RBAC, listing filters, Super-Admin-only Content Admin assignment, expectedVersion concurrency, and rollback', async () => {
      const app = createIsolatedApp();

      const superAdmin = await createTestAdmin({
        email: 'super@mandal.test',
        password: 'SuperPassword!123',
        roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      });
      const contentAdmin = await createTestAdmin({
        fullName: 'Active Content Admin',
        email: 'content@mandal.test',
        password: 'ContentPassword!123',
        roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      });
      const eventsAdmin = await createTestAdmin({
        email: 'events@mandal.test',
        password: 'EventsPassword!123',
        roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
      });
      const pendingContent = await createTestAdmin({
        email: 'pending-content@mandal.test',
        password: 'PendingPassword!123',
        roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
        onboardingStatus: 'pending',
      });
      const inactiveContent = await createTestAdmin({
        email: 'inactive-content@mandal.test',
        password: 'InactivePassword!123',
        roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
        isActive: false,
      });

      const superToken = await loginAs(app, 'super@mandal.test', 'SuperPassword!123');
      const contentToken = await loginAs(
        app,
        'content@mandal.test',
        'ContentPassword!123'
      );
      const eventsToken = await loginAs(
        app,
        'events@mandal.test',
        'EventsPassword!123'
      );

      // Seed 2 enquiries via public POST.
      const sub1 = await request(app).post('/api/enquiries').send({
        fullName: 'Kiran Shah',
        email: 'kiran@example.org',
        subject: 'Hall Booking Query',
        message: 'Checking community hall availability for cultural gathering.',
      });
      const sub2 = await request(app).post('/api/enquiries').send({
        fullName: 'Meera Desai',
        email: 'meera@example.org',
        subject: 'Volunteer Registration',
        message: 'Interested in volunteering during upcoming community festival.',
      });
      const enq1Id = sub1.body.data.enquiry.id;
      const enq2Id = sub2.body.data.enquiry.id;

      // RBAC checks.
      expect((await request(app).get('/api/enquiries')).status).toBe(401);
      expect(
        (
          await request(app)
            .get('/api/enquiries')
            .set('Authorization', `Bearer ${eventsToken}`)
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .get(`/api/enquiries/${enq1Id}`)
            .set('Authorization', `Bearer ${eventsToken}`)
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch(`/api/enquiries/${enq1Id}`)
            .set('Authorization', `Bearer ${eventsToken}`)
            .send({ status: 'in_review' })
        ).status
      ).toBe(403);

      // Invalid ObjectId / missing ID / invalid calendar date.
      expect(
        (
          await request(app)
            .get('/api/enquiries/bad-id')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .get('/api/enquiries/507f1f77bcf86cd799439011')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(404);
      expect(
        (
          await request(app)
            .get('/api/enquiries?fromDate=2026-02-30')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);

      // List + ReDoS/regex-metachar-safe search + unassigned filter + private field exclusion.
      const safeRegexProbe = await request(app)
        .get('/api/enquiries?handledBy=unassigned&search=Hall%20[Booking')
        .set('Authorization', `Bearer ${contentToken}`);
      expect(safeRegexProbe.status).toBe(200);
      expect(safeRegexProbe.body.data.enquiries).toHaveLength(0);

      const listRes = await request(app)
        .get('/api/enquiries?handledBy=unassigned&search=Hall')
        .set('Authorization', `Bearer ${contentToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.enquiries).toHaveLength(1);
      expect(listRes.body.data.enquiries[0].id).toBe(enq1Id);
      expect(listRes.body.data.enquiries[0].ipAddress).toBeUndefined();
      expect(listRes.body.data.enquiries[0].submissionHash).toBeUndefined();

      // Content Admin can update status & notes, but receives 403 if supplying handledBy.
      const contentAssignAttempt = await request(app)
        .patch(`/api/enquiries/${enq1Id}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ handledBy: contentAdmin._id.toString() });
      expect(contentAssignAttempt.status).toBe(403);

      const contentNoteUpdate = await request(app)
        .patch(`/api/enquiries/${enq1Id}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
          status: 'in_review',
          adminNotes: 'Private internal note regarding verification call.',
        });
      expect(contentNoteUpdate.status).toBe(200);
      expect(contentNoteUpdate.body.data.enquiry.version).toBe(1);

      // Audit log must never store adminNotes verbatim.
      const noteAudit = await ActivityLog.findOne({
        action: 'enquiry.status_change',
        resourceId: enq1Id,
      });
      expect(noteAudit).not.toBeNull();
      expect(JSON.stringify(noteAudit.metadata)).not.toContain(
        'Private internal note regarding verification call'
      );

      // Super Admin cannot assign pending, inactive, Super Admin, Events Admin, or unknown accounts,
      // and rejected assignment attempts MUST NOT increment assignmentLockVersion.
      const beforeRejectVersions = await Promise.all([
        Admin.findById(pendingContent._id).select('assignmentLockVersion'),
        Admin.findById(inactiveContent._id).select('assignmentLockVersion'),
        Admin.findById(superAdmin._id).select('assignmentLockVersion'),
        Admin.findById(eventsAdmin._id).select('assignmentLockVersion'),
      ]);

      for (const ineligibleId of [
        pendingContent._id.toString(),
        inactiveContent._id.toString(),
        superAdmin._id.toString(),
        eventsAdmin._id.toString(),
        '507f1f77bcf86cd799439011',
      ]) {
        const badAssign = await request(app)
          .patch(`/api/enquiries/${enq1Id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ handledBy: ineligibleId });
        expect(badAssign.status).toBe(400);
      }

      const afterRejectVersions = await Promise.all([
        Admin.findById(pendingContent._id).select('assignmentLockVersion'),
        Admin.findById(inactiveContent._id).select('assignmentLockVersion'),
        Admin.findById(superAdmin._id).select('assignmentLockVersion'),
        Admin.findById(eventsAdmin._id).select('assignmentLockVersion'),
      ]);
      expect(afterRejectVersions.map((d) => d.assignmentLockVersion)).toEqual(
        beforeRejectVersions.map((d) => d.assignmentLockVersion)
      );

      // Super Admin assigns to active completed Content Admin cleanly.
      const assignRes = await request(app)
        .patch(`/api/enquiries/${enq1Id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          handledBy: contentAdmin._id.toString(),
          expectedVersion: 1,
        });
      expect(assignRes.status).toBe(200);
      expect(assignRes.body.data.enquiry.handledBy).toEqual({
        id: contentAdmin._id.toString(),
        fullName: 'Active Content Admin',
        email: 'content@mandal.test',
        role: SYSTEM_ROLES.CONTENT_ADMIN,
      });
      expect(assignRes.body.data.enquiry.version).toBe(2);

      // Explicit unassignment with handledBy: null: Content Admin -> 403, Super Admin -> 200.
      const contentUnassignAttempt = await request(app)
        .patch(`/api/enquiries/${enq1Id}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ handledBy: null });
      expect(contentUnassignAttempt.status).toBe(403);

      const superUnassignRes = await request(app)
        .patch(`/api/enquiries/${enq1Id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ handledBy: null, expectedVersion: 2 });
      expect(superUnassignRes.status).toBe(200);
      expect(superUnassignRes.body.data.enquiry.handledBy).toBeNull();
      expect(superUnassignRes.body.data.enquiry.version).toBe(3);

      const unassignAudit = await ActivityLog.findOne({
        action: 'enquiry.assign',
        resourceId: enq1Id,
        'metadata.newHandledBy': null,
      });
      expect(unassignAudit).not.toBeNull();

      // Re-assign for expectedVersion conflict test below.
      const reassignRes = await request(app)
        .patch(`/api/enquiries/${enq1Id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ handledBy: contentAdmin._id.toString(), expectedVersion: 3 });
      expect(reassignRes.status).toBe(200);
      expect(reassignRes.body.data.enquiry.version).toBe(4);

      // Query filters: status, handledBy=<id>, date-range, sorting, and validation failures.
      await Enquiry.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(enq1Id) },
        {
          $set: {
            createdAt: new Date('2026-01-10T10:00:00.000Z'),
          },
        }
      );
      await Enquiry.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(enq2Id) },
        {
          $set: {
            createdAt: new Date('2026-02-15T12:00:00.000Z'),
          },
        }
      );

      const byStatusRes = await request(app)
        .get('/api/enquiries?status=in_review')
        .set('Authorization', `Bearer ${superToken}`);
      expect(byStatusRes.status).toBe(200);
      expect(byStatusRes.body.data.enquiries.map((e) => e.id)).toEqual([enq1Id]);

      const byHandlerRes = await request(app)
        .get(`/api/enquiries?handledBy=${contentAdmin._id.toString()}`)
        .set('Authorization', `Bearer ${superToken}`);
      expect(byHandlerRes.status).toBe(200);
      expect(byHandlerRes.body.data.enquiries.map((e) => e.id)).toEqual([enq1Id]);

      const byDateRangeRes = await request(app)
        .get('/api/enquiries?fromDate=2026-02-01&toDate=2026-02-28')
        .set('Authorization', `Bearer ${superToken}`);
      expect(byDateRangeRes.status).toBe(200);
      expect(byDateRangeRes.body.data.enquiries.map((e) => e.id)).toEqual([enq2Id]);

      const sortedAscRes = await request(app)
        .get('/api/enquiries?sortBy=createdAt&sortOrder=asc')
        .set('Authorization', `Bearer ${superToken}`);
      expect(sortedAscRes.status).toBe(200);
      expect(sortedAscRes.body.data.enquiries.map((e) => e.id)).toEqual([
        enq1Id,
        enq2Id,
      ]);

      const sortedStatusDescRes = await request(app)
        .get('/api/enquiries?sortBy=status&sortOrder=desc')
        .set('Authorization', `Bearer ${superToken}`);
      expect(sortedStatusDescRes.status).toBe(200);
      expect(sortedStatusDescRes.body.data.enquiries.map((e) => e.status)).toEqual([
        'new',
        'in_review',
      ]);

      // Invalid query / PATCH validation failures.
      expect(
        (
          await request(app)
            .get('/api/enquiries?status=invalid_status')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .get('/api/enquiries?handledBy=not-an-id')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .get('/api/enquiries?sortBy=email')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .get('/api/enquiries?fromDate=2026-03-10&toDate=2026-03-01')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .patch('/api/enquiries/bad-id')
            .set('Authorization', `Bearer ${superToken}`)
            .send({ status: 'resolved' })
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .patch('/api/enquiries/507f1f77bcf86cd799439011')
            .set('Authorization', `Bearer ${superToken}`)
            .send({ status: 'resolved' })
        ).status
      ).toBe(404);
      expect(
        (
          await request(app)
            .patch(`/api/enquiries/${enq1Id}`)
            .set('Authorization', `Bearer ${superToken}`)
            .send({ expectedVersion: 4 })
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .patch(`/api/enquiries/${enq1Id}`)
            .set('Authorization', `Bearer ${superToken}`)
            .send({ status: 'resolved', unexpectedField: true })
        ).status
      ).toBe(400);

      // Parallel PATCH with same expectedVersion allows only one winner; disjoint edits preserve both.
      const [vRace1, vRace2] = await Promise.all([
        request(app)
          .patch(`/api/enquiries/${enq1Id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ status: 'resolved', expectedVersion: 4 }),
        request(app)
          .patch(`/api/enquiries/${enq1Id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ adminNotes: 'Updated note B', expectedVersion: 4 }),
      ]);
      expect([vRace1.status, vRace2.status].sort((a, b) => a - b)).toEqual([
        200, 409,
      ]);

      const [disjointStatus, disjointNotes] = await Promise.all([
        request(app)
          .patch(`/api/enquiries/${enq2Id}`)
          .set('Authorization', `Bearer ${contentToken}`)
          .send({ status: 'in_review' }),
        request(app)
          .patch(`/api/enquiries/${enq2Id}`)
          .set('Authorization', `Bearer ${contentToken}`)
          .send({ adminNotes: 'Parallel note preserved' }),
      ]);
      expect(disjointStatus.status).toBe(200);
      expect(disjointNotes.status).toBe(200);

      const enq2After = await Enquiry.findById(enq2Id);
      expect(enq2After.status).toBe('in_review');
      expect(enq2After.adminNotes).toBe('Parallel note preserved');

      // Rollback when ActivityLog fails during PATCH.
      vi.spyOn(ActivityLog, 'create').mockRejectedValueOnce(
        new Error('Simulated audit failure')
      );
      const failPatch = await request(app)
        .patch(`/api/enquiries/${enq2Id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ handledBy: contentAdmin._id.toString() });
      expect(failPatch.status).toBe(500);
      const enq2RolledBack = await Enquiry.findById(enq2Id);
      expect(enq2RolledBack.handledBy).toBeNull();
    });

    it('serializes concurrent enquiry assignment vs Content Admin deactivation/demotion and preserves resolved/archived history', async () => {
      const app = createIsolatedApp();

      await createTestAdmin({
        email: 'super@mandal.test',
        password: 'SuperPassword!123',
        roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      });
      const contentAdminA = await createTestAdmin({
        fullName: 'Handler A',
        email: 'handler-a@mandal.test',
        password: 'ContentPassword!123',
        roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      });
      const contentAdminB = await createTestAdmin({
        fullName: 'Handler B',
        email: 'handler-b@mandal.test',
        password: 'ContentPassword!123',
        roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      });

      const superToken = await loginAs(app, 'super@mandal.test', 'SuperPassword!123');

      // Non-eligibility fullName change must NOT bump assignmentLockVersion.
      const beforeNameEdit = await Admin.findById(contentAdminA._id);
      const nameOnlyRes = await request(app)
        .patch(`/api/admins/${contentAdminA._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ fullName: 'Handler A Renamed' });
      expect(nameOnlyRes.status).toBe(200);
      const afterNameEdit = await Admin.findById(contentAdminA._id);
      expect(afterNameEdit.assignmentLockVersion).toBe(
        beforeNameEdit.assignmentLockVersion
      );

      // Historical resolved & archived enquiries remain assigned when admin is deactivated,
      // while open (new / in_review) enquiries are atomically unassigned.
      const [newEnq, inReviewEnq, resolvedEnq, archivedEnq] = await Enquiry.create([
        {
          fullName: 'Visitor New',
          email: 'v1@example.org',
          subject: 'Open New Enquiry',
          message: 'Open enquiry in new status awaiting response.',
          status: 'new',
          handledBy: contentAdminA._id,
        },
        {
          fullName: 'Visitor Review',
          email: 'v2@example.org',
          subject: 'Open Review Enquiry',
          message: 'Open enquiry currently in review by content admin.',
          status: 'in_review',
          handledBy: contentAdminA._id,
        },
        {
          fullName: 'Visitor Resolved',
          email: 'v3@example.org',
          subject: 'Historical Resolved Enquiry',
          message: 'Completed enquiry whose historical handler must be preserved.',
          status: 'resolved',
          handledBy: contentAdminA._id,
        },
        {
          fullName: 'Visitor Archived',
          email: 'v4@example.org',
          subject: 'Historical Archived Enquiry',
          message: 'Archived enquiry whose historical handler must be preserved.',
          status: 'archived',
          handledBy: contentAdminA._id,
        },
      ]);

      // Race Order 1 (Deactivation commits FIRST while Assignment holds pre-deactivation snapshot):
      // Assignment pauses right before Admin.findOneAndUpdate; deactivation commits first;
      // assignment resumes, receives null (400), and does NOT increment assignmentLockVersion.
      const raceDeactivateEnqA = await Enquiry.create({
        fullName: 'Race Deactivate Visitor A',
        email: 'race-deact-a@example.org',
        subject: 'Deactivation Order A',
        message: 'Testing deactivation winning commit order deterministically.',
        status: 'new',
      });
      const enteredOrderA = createDeferred();
      const allowOrderA = createDeferred();
      const origAdminFindOneAndUpdate = Admin.findOneAndUpdate.bind(Admin);
      const orderASpy = vi
        .spyOn(Admin, 'findOneAndUpdate')
        .mockImplementationOnce((...args) => {
          const query = origAdminFindOneAndUpdate(...args);
          const origExec = query.exec.bind(query);
          query.exec = async () => {
            enteredOrderA.resolve();
            await allowOrderA.promise;
            return origExec();
          };
          return query;
        });

      const assignOrderAPromise = request(app)
        .patch(`/api/enquiries/${raceDeactivateEnqA._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ handledBy: contentAdminB._id.toString() })
        .then((res) => res);
      await awaitBarrier(enteredOrderA.promise, 'enteredOrderA');

      const adminBStartVersion = (
        await Admin.findById(contentAdminB._id).select('assignmentLockVersion')
      ).assignmentLockVersion;
      const deactWinnerRes = await request(app)
        .patch(`/api/admins/${contentAdminB._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ isActive: false });
      expect(deactWinnerRes.status).toBe(200);

      allowOrderA.resolve();
      const assignOrderARes = await assignOrderAPromise;
      expect(assignOrderARes.status).toBe(400);
      orderASpy.mockRestore();

      const adminBAfterOrderA = await Admin.findById(contentAdminB._id);
      expect(adminBAfterOrderA.isActive).toBe(false);
      // Incremented once by deactivation, NEVER by the rejected assignment.
      expect(adminBAfterOrderA.assignmentLockVersion).toBe(adminBStartVersion + 1);
      expect((await Enquiry.findById(raceDeactivateEnqA._id)).handledBy).toBeNull();

      // Re-activate Content Admin B for Order 2 test (Deactivation holds pre-assignment snapshot;
      // Assignment commits handledBy FIRST -> Deactivation retries via WriteConflict -> atomically unassigns).
      const reactivateB = await request(app)
        .patch(`/api/admins/${contentAdminB._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ isActive: true });
      expect(reactivateB.status).toBe(200);

      const raceDeactivateEnqB = await Enquiry.create({
        fullName: 'Race Deactivate Visitor B',
        email: 'race-deact-b@example.org',
        subject: 'Deactivation Order B',
        message: 'Testing assignment committing first then deactivation retrying.',
        status: 'new',
      });
      const enteredOrderB = createDeferred();
      const allowOrderB = createDeferred();
      const origRefreshUpdateMany = RefreshToken.updateMany.bind(RefreshToken);
      const orderBSpy = vi
        .spyOn(RefreshToken, 'updateMany')
        .mockImplementationOnce(async (...args) => {
          enteredOrderB.resolve();
          await allowOrderB.promise;
          return origRefreshUpdateMany(...args);
        });

      const deactOrderBPromise = request(app)
        .patch(`/api/admins/${contentAdminB._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ isActive: false })
        .then((res) => res);
      await awaitBarrier(enteredOrderB.promise, 'enteredOrderB');

      const assignWinnerRes = await request(app)
        .patch(`/api/enquiries/${raceDeactivateEnqB._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ handledBy: contentAdminB._id.toString() });
      expect(assignWinnerRes.status).toBe(200);

      allowOrderB.resolve();
      const deactOrderBRes = await deactOrderBPromise;
      expect(deactOrderBRes.status).toBe(200);
      orderBSpy.mockRestore();

      expect((await Admin.findById(contentAdminB._id)).isActive).toBe(false);
      expect((await Enquiry.findById(raceDeactivateEnqB._id)).handledBy).toBeNull();

      // Race Order 1 & 2 for Role Demotion (content_admin -> events_gallery_admin):
      // Order 1: Demotion commits first while assignment holds pre-demotion snapshot -> 400 & no version bump.
      const enteredDemoteOrderA = createDeferred();
      const allowDemoteOrderA = createDeferred();
      const demoteOrderASpy = vi
        .spyOn(Admin, 'findOneAndUpdate')
        .mockImplementationOnce((...args) => {
          const query = origAdminFindOneAndUpdate(...args);
          const origExec = query.exec.bind(query);
          query.exec = async () => {
            enteredDemoteOrderA.resolve();
            await allowDemoteOrderA.promise;
            return origExec();
          };
          return query;
        });

      const assignDemoteOrderAPromise = request(app)
        .patch(`/api/enquiries/${newEnq._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ handledBy: contentAdminA._id.toString() })
        .then((res) => res);
      await awaitBarrier(enteredDemoteOrderA.promise, 'enteredDemoteOrderA');

      const demoteOrderARes = await request(app)
        .patch(`/api/admins/${contentAdminA._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ role: SYSTEM_ROLES.EVENTS_GALLERY_ADMIN });
      expect(demoteOrderARes.status).toBe(200);

      allowDemoteOrderA.resolve();
      const assignDemoteOrderARes = await assignDemoteOrderAPromise;
      expect(assignDemoteOrderARes.status).toBe(400);
      demoteOrderASpy.mockRestore();

      // Restore Content Admin A role, then verify Order 2: Assignment commits first ->
      // Demotion hits WriteConflict, retries cleanly, unassigns open enquiries, preserves resolved/archived!
      await request(app)
        .patch(`/api/admins/${contentAdminA._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ role: SYSTEM_ROLES.CONTENT_ADMIN });

      const enteredDemoteOrderB = createDeferred();
      const allowDemoteOrderB = createDeferred();
      const demoteOrderBSpy = vi
        .spyOn(RefreshToken, 'updateMany')
        .mockImplementationOnce(async (...args) => {
          enteredDemoteOrderB.resolve();
          await allowDemoteOrderB.promise;
          return origRefreshUpdateMany(...args);
        });

      const demoteOrderBPromise = request(app)
        .patch(`/api/admins/${contentAdminA._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ role: SYSTEM_ROLES.EVENTS_GALLERY_ADMIN })
        .then((res) => res);
      await awaitBarrier(enteredDemoteOrderB.promise, 'enteredDemoteOrderB');

      const assignBeforeDemoteCommits = await request(app)
        .patch(`/api/enquiries/${newEnq._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ handledBy: contentAdminA._id.toString() });
      expect(assignBeforeDemoteCommits.status).toBe(200);

      allowDemoteOrderB.resolve();
      const demoteOrderBRes = await demoteOrderBPromise;
      expect(demoteOrderBRes.status).toBe(200);
      demoteOrderBSpy.mockRestore();

      const [
        persistedAdminA,
        persistedNew,
        persistedInReview,
        persistedResolved,
        persistedArchived,
      ] = await Promise.all([
        Admin.findById(contentAdminA._id).populate('role'),
        Enquiry.findById(newEnq._id),
        Enquiry.findById(inReviewEnq._id),
        Enquiry.findById(resolvedEnq._id),
        Enquiry.findById(archivedEnq._id),
      ]);

      expect(persistedAdminA.role.name).toBe(SYSTEM_ROLES.EVENTS_GALLERY_ADMIN);
      expect(persistedNew.handledBy).toBeNull();
      expect(persistedInReview.handledBy).toBeNull();
      expect(persistedResolved.handledBy.toString()).toBe(
        contentAdminA._id.toString()
      );
      expect(persistedArchived.handledBy.toString()).toBe(
        contentAdminA._id.toString()
      );
    });
  });

  describe('GET /api/dashboard/summary (Real DB Metrics & Permission Isolation)', () => {
    it('returns real database counts scoped strictly by role permissions without querying or leaking unauthorized data', async () => {
      const app = createIsolatedApp();

      const superAdmin = await createTestAdmin({
        email: 'super@mandal.test',
        password: 'SuperPassword!123',
        roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      });
      const contentAdmin = await createTestAdmin({
        email: 'content@mandal.test',
        password: 'ContentPassword!123',
        roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      });
      await createTestAdmin({
        email: 'events@mandal.test',
        password: 'EventsPassword!123',
        roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
      });

      await Setting.create({
        mandalName: {
          en: 'Shree Umreth Khadayta Mitra Mandal',
          gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
        },
        officialLogo: {
          url: 'https://res.cloudinary.com/demo/image/upload/logo.png',
          publicId: 'private-secret-public-id',
        },
        contact: {
          email: 'private-admin-contact@mandal.test',
        },
        updatedBy: superAdmin._id,
        version: 4,
      });

      await Page.create([
        {
          slug: 'published-page',
          status: 'published',
          title: { en: 'Published', gu: 'પ્રકાશિત' },
          introduction: { en: 'Intro', gu: 'પરિચય' },
        },
        {
          slug: 'draft-page',
          status: 'draft',
          title: { en: 'Draft', gu: 'ડ્રાફ્ટ' },
        },
        {
          slug: 'unpublished-page',
          status: 'unpublished',
          title: { en: 'Unpublished', gu: 'અપ્રકાશિત' },
        },
        {
          slug: 'archived-page',
          status: 'archived',
          title: { en: 'Archived', gu: 'આર્કાઇવ્ડ' },
        },
        {
          slug: 'deleted-page',
          status: 'archived',
          isDeleted: true,
          deletedAt: new Date(),
          title: { en: 'Deleted', gu: 'કાઢેલ' },
        },
      ]);

      await Enquiry.create([
        {
          fullName: 'E1',
          email: 'e1@example.org',
          subject: 'New unassigned',
          message: 'Message text longer than ten chars 1.',
          status: 'new',
          handledBy: null,
        },
        {
          fullName: 'E2',
          email: 'e2@example.org',
          subject: 'Review assigned',
          message: 'Message text longer than ten chars 2.',
          status: 'in_review',
          handledBy: contentAdmin._id,
        },
        {
          fullName: 'E3',
          email: 'e3@example.org',
          subject: 'Resolved enquiry',
          message: 'Message text longer than ten chars 3.',
          status: 'resolved',
          handledBy: contentAdmin._id,
        },
        {
          fullName: 'E4',
          email: 'e4@example.org',
          subject: 'Archived unassigned',
          message: 'Message text longer than ten chars 4.',
          status: 'archived',
          handledBy: null,
        },
      ]);

      const superToken = await loginAs(app, 'super@mandal.test', 'SuperPassword!123');
      const contentToken = await loginAs(
        app,
        'content@mandal.test',
        'ContentPassword!123'
      );
      const eventsToken = await loginAs(
        app,
        'events@mandal.test',
        'EventsPassword!123'
      );

      // 1. Super Admin sees all Phase 3 real DB counts + safe Settings metadata only.
      const superDash = await request(app)
        .get('/api/dashboard/summary')
        .set('Authorization', `Bearer ${superToken}`);
      expect(superDash.status).toBe(200);
      expect(superDash.body.data.metrics.pages).toEqual({
        total: 4,
        published: 1,
        draft: 1,
        unpublished: 1,
        archived: 1,
      });
      expect(superDash.body.data.metrics.enquiries).toEqual({
        total: 4,
        pending: 2,
        byStatus: {
          new: 1,
          in_review: 1,
          resolved: 1,
          archived: 1,
        },
        unassigned: 1,
      });
      expect(superDash.body.data.metrics.settings).toEqual({
        initialized: true,
        version: 4,
        lastUpdatedAt: expect.any(String),
      });
      // No private Setting fields leaked.
      expect(superDash.body.data.metrics.settings.key).toBeUndefined();
      expect(superDash.body.data.metrics.settings.updatedBy).toBeUndefined();
      expect(superDash.body.data.metrics.settings.contact).toBeUndefined();
      expect(JSON.stringify(superDash.body.data.metrics.settings)).not.toContain(
        'private-secret-public-id'
      );
      expect(superDash.body.data.unavailableModules).toEqual([]);

      // 2. Content Admin queries ONLY Page and Enquiry collections; never Admin, Role, ActivityLog, or Setting.
      // (Note: authenticate middleware calls Admin.findById().populate('role') which touches Role.find;
      // dashboard queries themselves use Admin.countDocuments/aggregate, Role.countDocuments, etc.)
      const adminCountSpy = vi.spyOn(Admin, 'countDocuments');
      const adminAggSpy = vi.spyOn(Admin, 'aggregate');
      const roleCountSpy = vi.spyOn(Role, 'countDocuments');
      const logCountSpy = vi.spyOn(ActivityLog, 'countDocuments');
      const logFindSpy = vi.spyOn(ActivityLog, 'find');
      const settingFindOneSpy = vi.spyOn(Setting, 'findOne');

      const contentDash = await request(app)
        .get('/api/dashboard/summary')
        .set('Authorization', `Bearer ${contentToken}`);
      expect(contentDash.status).toBe(200);
      expect(Object.keys(contentDash.body.data.metrics).sort()).toEqual([
        'announcements',
        'committee',
        'enquiries',
        'events',
        'gallery',
        'media',
        'pages',
        'presidents',
      ]);
      expect(contentDash.body.data.recentActivities).toBeUndefined();
      expect(adminCountSpy).not.toHaveBeenCalled();
      expect(adminAggSpy).not.toHaveBeenCalled();
      expect(roleCountSpy).not.toHaveBeenCalled();
      expect(logCountSpy).not.toHaveBeenCalled();
      expect(logFindSpy).not.toHaveBeenCalled();
      expect(settingFindOneSpy).not.toHaveBeenCalled();
      expect(contentDash.body.data.unavailableModules).toEqual([]);

      // Direct service-level check also confirms Role.find is never called for non-ADMINS_MANAGE callers.
      const { getDashboardSummary } = await import('../services/dashboardService.js');
      const populatedContentAdmin = await Admin.findById(contentAdmin._id).populate(
        'role'
      );
      const roleFindSpy = vi.spyOn(Role, 'find');
      const directContentDash = await getDashboardSummary({
        admin: populatedContentAdmin,
      });
      expect(Object.keys(directContentDash.metrics).sort()).toEqual([
        'announcements',
        'committee',
        'enquiries',
        'events',
        'gallery',
        'media',
        'pages',
        'presidents',
      ]);
      expect(roleFindSpy).not.toHaveBeenCalled();

      // 3. Events & Gallery Admin queries NONE of the privileged collections.
      const pageAggSpy = vi.spyOn(Page, 'aggregate');
      const enquiryAggSpy = vi.spyOn(Enquiry, 'aggregate');
      const enquiryCountSpy = vi.spyOn(Enquiry, 'countDocuments');

      const eventsDash = await request(app)
        .get('/api/dashboard/summary')
        .set('Authorization', `Bearer ${eventsToken}`);
      expect(eventsDash.status).toBe(200);
      expect(eventsDash.body.data.metrics.admins).toBeUndefined();
      expect(eventsDash.body.data.metrics.pages).toBeUndefined();
      expect(eventsDash.body.data.metrics.enquiries).toBeUndefined();
      expect(eventsDash.body.data.metrics.settings).toBeUndefined();
      expect(eventsDash.body.data.metrics.activityLogs).toBeUndefined();
      expect(eventsDash.body.data.metrics.presidents).toBeUndefined();
      expect(eventsDash.body.data.metrics.committee).toBeUndefined();
      expect(eventsDash.body.data.metrics.announcements).toBeUndefined();
      expect(eventsDash.body.data.metrics.gallery).toEqual({
        albums: 0,
        publishedAlbums: 0,
        images: 0,
      });
      expect(eventsDash.body.data.metrics.events).toEqual({
        total: 0,
        published: 0,
        upcoming: 0,
      });
      expect(eventsDash.body.data.metrics.media).toEqual({ total: 0 });
      expect(eventsDash.body.data.recentActivities).toBeUndefined();
      expect(eventsDash.body.data.unavailableModules).toEqual([]);
      expect(adminCountSpy).not.toHaveBeenCalled();
      expect(roleCountSpy).not.toHaveBeenCalled();
      expect(logCountSpy).not.toHaveBeenCalled();
      expect(settingFindOneSpy).not.toHaveBeenCalled();
      expect(pageAggSpy).not.toHaveBeenCalled();
      expect(enquiryAggSpy).not.toHaveBeenCalled();
      expect(enquiryCountSpy).not.toHaveBeenCalled();
    });
  });
});
