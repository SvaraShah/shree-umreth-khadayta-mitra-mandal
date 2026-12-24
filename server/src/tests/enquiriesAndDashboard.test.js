import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Admin } from '../models/Admin.js';
import { computeEnquirySubmissionHash, Enquiry } from '../models/Enquiry.js';
import { EnquirySubmissionLock } from '../models/EnquirySubmissionLock.js';
import { Page } from '../models/Page.js';
import { Role } from '../models/Role.js';
import { Setting } from '../models/Setting.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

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

      // 3. E11000 on lock creation NEVER blindly assumes an enquiry was submitted.
      const e11000App = createIsolatedApp();
      const orphanedPayload = {
        fullName: 'Orphaned Lock Check',
        email: 'orphan@example.org',
        subject: 'E11000 Verification',
        message: 'Ensuring E11000 checks real Enquiry rows rather than failing blindly.',
      };
      const orphanedHash = computeEnquirySubmissionHash(orphanedPayload);
      await EnquirySubmissionLock.create({
        submissionHash: orphanedHash,
        lastSubmittedAt: new Date(),
        lockVersion: 1,
      });
      // Notice: ZERO Enquiry rows exist for orphanedHash despite lock timestamp.
      const orphanSubmitRes = await request(e11000App)
        .post('/api/enquiries')
        .send(orphanedPayload);
      expect(orphanSubmitRes.status).toBe(201);
      expect(await Enquiry.countDocuments({ submissionHash: orphanedHash })).toBe(1);

      // Simulate E11000 during initial lock creation where NO Enquiry exists yet:
      const e11000NoEnquiryPayload = {
        fullName: 'E11000 Recovery',
        email: 'e11000@example.org',
        subject: 'Duplicate Key Recovery',
        message: 'Simulating concurrent E11000 when lock exists without a recent enquiry.',
      };
      const e11000Err = new Error('E11000 duplicate key');
      e11000Err.code = 11000;
      vi.spyOn(EnquirySubmissionLock, 'create').mockRejectedValueOnce(e11000Err);
      const recoveredRes = await request(e11000App)
        .post('/api/enquiries')
        .send(e11000NoEnquiryPayload);
      expect(recoveredRes.status).toBe(201);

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

      // Super Admin cannot assign pending, inactive, Super Admin, Events Admin, or unknown accounts.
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

      // Parallel PATCH with same expectedVersion allows only one winner; disjoint edits preserve both.
      const [vRace1, vRace2] = await Promise.all([
        request(app)
          .patch(`/api/enquiries/${enq1Id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ status: 'resolved', expectedVersion: 2 }),
        request(app)
          .patch(`/api/enquiries/${enq1Id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ adminNotes: 'Updated note B', expectedVersion: 2 }),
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

      // Race open enquiry assignment (to Handler B) concurrently against Handler B deactivation.
      const raceDeactivateEnq = await Enquiry.create({
        fullName: 'Race Deactivate Visitor',
        email: 'race-deact@example.org',
        subject: 'Deactivation Race Subject',
        message: 'Testing assignment vs deactivation race on MongoMemoryReplSet.',
        status: 'new',
      });

      const [assignDeactRes, deactivateRes] = await Promise.all([
        request(app)
          .patch(`/api/enquiries/${raceDeactivateEnq._id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ handledBy: contentAdminB._id.toString() }),
        request(app)
          .patch(`/api/admins/${contentAdminB._id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ isActive: false }),
      ]);

      expect(deactivateRes.status).toBe(200);
      expect([200, 400]).toContain(assignDeactRes.status);

      const persistedAdminB = await Admin.findById(contentAdminB._id);
      const persistedRaceDeactEnq = await Enquiry.findById(raceDeactivateEnq._id);
      expect(persistedAdminB.isActive).toBe(false);
      // Invariant holds regardless of which transaction acquired the lock first:
      expect(persistedRaceDeactEnq.handledBy).toBeNull();

      // Race open enquiry assignment (to Handler A) concurrently against Handler A demotion to Events Admin.
      const [assignDemoteRes, demoteRes] = await Promise.all([
        request(app)
          .patch(`/api/enquiries/${newEnq._id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ handledBy: contentAdminA._id.toString() }),
        request(app)
          .patch(`/api/admins/${contentAdminA._id}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ role: SYSTEM_ROLES.EVENTS_GALLERY_ADMIN }),
      ]);

      expect(demoteRes.status).toBe(200);
      expect([200, 400]).toContain(assignDemoteRes.status);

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
      expect(
        superDash.body.data.unavailableModules.map((m) => m.key)
      ).toEqual(['presidents', 'committee', 'gallery', 'events', 'announcements']);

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
        'enquiries',
        'pages',
      ]);
      expect(contentDash.body.data.recentActivities).toBeUndefined();
      expect(adminCountSpy).not.toHaveBeenCalled();
      expect(adminAggSpy).not.toHaveBeenCalled();
      expect(roleCountSpy).not.toHaveBeenCalled();
      expect(logCountSpy).not.toHaveBeenCalled();
      expect(logFindSpy).not.toHaveBeenCalled();
      expect(settingFindOneSpy).not.toHaveBeenCalled();
      expect(
        contentDash.body.data.unavailableModules.map((m) => m.key)
      ).toEqual(['presidents', 'committee', 'gallery', 'events', 'announcements']);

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
        'enquiries',
        'pages',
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
      expect(eventsDash.body.data.metrics).toEqual({});
      expect(eventsDash.body.data.recentActivities).toBeUndefined();
      expect(eventsDash.body.data.unavailableModules.map((m) => m.key)).toEqual([
        'gallery',
        'events',
      ]);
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
