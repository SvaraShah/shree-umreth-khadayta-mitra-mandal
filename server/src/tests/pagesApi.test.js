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
import { PERMISSIONS, SYSTEM_ROLES } from '../constants/rbac.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Page } from '../models/Page.js';
import { Role } from '../models/Role.js';
import { seedDefaultAboutPage } from '../scripts/seed.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

describe('Milestone 3.2B.3 Pages API (/api/pages)', () => {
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
    vi.restoreAllMocks();
  });

  async function loginAs(email, password) {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password });
    expect(res.status).toBe(200);
    return res.body.data.accessToken;
  }

  describe('GET /api/pages/public/:slug', () => {
    it('returns published non-deleted pages without private metadata and returns 404 for draft, unpublished, archived, or deleted pages', async () => {
      await seedDefaultAboutPage();

      // Seeded About page starts as draft -> 404 publicly.
      const draftAboutPublic = await request(app).get('/api/pages/public/about');
      expect(draftAboutPublic.status).toBe(404);

      // Malformed slug -> 400.
      const badSlugPublic = await request(app).get('/api/pages/public/Invalid_Slug!');
      expect(badSlugPublic.status).toBe(400);

      // Publish About page cleanly via document save -> 200 publicly with stripped internal metadata.
      const aboutDoc = await Page.findOne({ slug: 'about', isDeleted: false });
      aboutDoc.status = 'published';
      aboutDoc.publishedAt = new Date();
      await aboutDoc.save();

      const publishedAbout = await request(app).get('/api/pages/public/about');
      expect(publishedAbout.status).toBe(200);
      const pubPage = publishedAbout.body.data.page;
      expect(pubPage.slug).toBe('about');
      expect(pubPage.title.en).toBe('About Us');
      expect(pubPage.title.gu).toBe('અમારા વિશે');
      expect(pubPage.initiatives).toHaveLength(3);
      // Unverified establishmentYear placeholder returns null instead of presenting placeholder text as verified.
      expect(pubPage.establishmentYear).toBeNull();

      // Internal metadata excluded.
      expect(pubPage._id).toBeUndefined();
      expect(pubPage.id).toBeUndefined();
      expect(pubPage.createdBy).toBeUndefined();
      expect(pubPage.updatedBy).toBeUndefined();
      expect(pubPage.deletedBy).toBeUndefined();
      expect(pubPage.deletedAt).toBeUndefined();
      expect(pubPage.isDeleted).toBeUndefined();
      expect(pubPage.isSystem).toBeUndefined();
      expect(pubPage.version).toBeUndefined();
      expect(pubPage.status).toBeUndefined();

      // Unpublished, archived, and soft-deleted pages -> 404 publicly.
      await Page.create({
        slug: 'unpub-page',
        status: 'unpublished',
        title: { en: 'Unpublished', gu: 'અપ્રકાશિત' },
        introduction: { en: 'Intro', gu: 'પરિચય' },
      });
      await Page.create({
        slug: 'archived-page',
        status: 'archived',
        title: { en: 'Archived', gu: 'સંગ્રહિત' },
        introduction: { en: 'Intro', gu: 'પરિચય' },
      });
      await Page.create({
        slug: 'deleted-page',
        status: 'archived',
        isDeleted: true,
        deletedAt: new Date(),
        title: { en: 'Deleted', gu: 'દૂર કરેલ' },
        introduction: { en: 'Intro', gu: 'પરિચય' },
      });

      expect((await request(app).get('/api/pages/public/unpub-page')).status).toBe(404);
      expect((await request(app).get('/api/pages/public/archived-page')).status).toBe(404);
      expect((await request(app).get('/api/pages/public/deleted-page')).status).toBe(404);
    });
  });

  describe('Admin listing, retrieval, auth, and RBAC', () => {
    it('enforces auth, RBAC, ObjectId validation, pagination, ReDoS-safe search, sorting, and authorized deleted filtering', async () => {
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
      await createTestAdmin({
        email: 'events@mandal.test',
        password: 'EventsPassword!123',
        roleId: roles[SYSTEM_ROLES.EVENTS_GALLERY_ADMIN]._id,
      });

      const superToken = await loginAs('super@mandal.test', 'SuperPassword!123');
      const contentToken = await loginAs('content@mandal.test', 'ContentPassword!123');
      const eventsToken = await loginAs('events@mandal.test', 'EventsPassword!123');

      await seedDefaultAboutPage();
      const custom1 = await Page.create({
        slug: 'alpha-charter',
        status: 'published',
        title: { en: 'Alpha [Charter+Guide]', gu: 'આલ્ફા' },
        introduction: { en: 'Alpha intro', gu: 'પરિચય' },
        publishedAt: new Date(),
      });
      await Page.create({
        slug: 'beta-rules',
        status: 'draft',
        title: { en: 'Beta Rules' },
      });
      await Page.create({
        slug: 'removed-note',
        status: 'archived',
        isDeleted: true,
        deletedAt: new Date(),
        title: { en: 'Removed Note' },
      });

      // Unauthenticated and Events Admin rejected.
      expect((await request(app).get('/api/pages')).status).toBe(401);
      expect(
        (
          await request(app)
            .get('/api/pages')
            .set('Authorization', `Bearer ${eventsToken}`)
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .get(`/api/pages/${custom1._id}`)
            .set('Authorization', `Bearer ${eventsToken}`)
        ).status
      ).toBe(403);

      // Content Admin and Super Admin allowed; ObjectId validation & 404 checks.
      expect(
        (
          await request(app)
            .get('/api/pages/invalid-object-id')
            .set('Authorization', `Bearer ${contentToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .get('/api/pages/507f1f77bcf86cd799439011')
            .set('Authorization', `Bearer ${contentToken}`)
        ).status
      ).toBe(404);

      const pageDetail = await request(app)
        .get(`/api/pages/${custom1._id}`)
        .set('Authorization', `Bearer ${contentToken}`);
      expect(pageDetail.status).toBe(200);
      expect(pageDetail.body.data.page.slug).toBe('alpha-charter');

      // Pagination & defaults (excludes isDeleted: true).
      const listRes = await request(app)
        .get('/api/pages?page=1&limit=2&sortBy=slug&sortOrder=asc')
        .set('Authorization', `Bearer ${superToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.pages).toHaveLength(2);
      expect(listRes.body.meta.pagination).toEqual({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      expect(listRes.body.data.pages.map((p) => p.slug)).toEqual([
        'about',
        'alpha-charter',
      ]);

      // Status, slug, and ReDoS-safe search filtering.
      const searchRes = await request(app)
        .get('/api/pages?status=published&search=%5BCharter%2BGuide%5D')
        .set('Authorization', `Bearer ${contentToken}`);
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.pages).toHaveLength(1);
      expect(searchRes.body.data.pages[0].slug).toBe('alpha-charter');

      // Deleted filter permitted for pages:manage, blocked for read-only role.
      const deletedRes = await request(app)
        .get('/api/pages?isDeleted=true')
        .set('Authorization', `Bearer ${contentToken}`);
      expect(deletedRes.status).toBe(200);
      expect(deletedRes.body.data.pages).toHaveLength(1);
      expect(deletedRes.body.data.pages[0].slug).toBe('removed-note');

      // Temporarily restrict Content Admin permissions in DB to pages:read only -> isDeleted=true rejected 403.
      await Role.findByIdAndUpdate(roles[SYSTEM_ROLES.CONTENT_ADMIN]._id, {
        $set: { permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.PAGES_READ] },
      });
      const readOnlyDeletedAttempt = await request(app)
        .get('/api/pages?isDeleted=true')
        .set('Authorization', `Bearer ${contentToken}`);
      expect(readOnlyDeletedAttempt.status).toBe(403);

      // Invalid pagination/query rejected.
      expect(
        (
          await request(app)
            .get('/api/pages?limit=101')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
      expect(
        (
          await request(app)
            .get('/api/pages?unknownParam=1')
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(400);
    });
  });

  describe('POST /api/pages (Create)', () => {
    it('creates draft pages, rejects direct publish, unknown/internal fields, invalid slugs, and duplicate slugs', async () => {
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

      const contentToken = await loginAs('content@mandal.test', 'ContentPassword!123');
      const eventsToken = await loginAs('events@mandal.test', 'EventsPassword!123');

      expect(
        (
          await request(app)
            .post('/api/pages')
            .set('Authorization', `Bearer ${eventsToken}`)
            .send({ slug: 'events-blocked', title: { en: 'Blocked' } })
        ).status
      ).toBe(403);

      const invalidPayloads = [
        { slug: 'Bad Slug!', title: { en: 'Bad' } },
        { slug: 'valid-slug', title: { en: '' } },
        { slug: 'valid-slug', title: { en: 'Valid' }, status: 'published' },
        { slug: 'valid-slug', title: { en: 'Valid' }, unknownField: true },
        { slug: 'valid-slug', title: { en: 'Valid' }, isSystem: true },
        { slug: 'valid-slug', title: { en: 'Valid' }, isDeleted: false },
        { slug: 'valid-slug', title: { en: 'Valid' }, createdBy: '507f1f77bcf86cd799439011' },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post('/api/pages')
          .set('Authorization', `Bearer ${contentToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const createRes = await request(app)
        .post('/api/pages')
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
          slug: 'community-charter',
          title: { en: 'Community Charter' },
          introduction: { en: 'Draft introduction' },
          initiatives: [
            {
              key: 'pillar-1',
              title: { en: 'Pillar One', gu: '' },
              description: { en: 'Draft description', gu: '' },
            },
          ],
        });

      expect(createRes.status).toBe(201);
      const created = createRes.body.data.page;
      expect(created.slug).toBe('community-charter');
      expect(created.status).toBe('draft');
      expect(created.isSystem).toBe(false);
      expect(created.createdBy.email).toBe('content@mandal.test');
      expect(created.updatedBy.email).toBe('content@mandal.test');

      // Duplicate active slug rejected with 409.
      const dupRes = await request(app)
        .post('/api/pages')
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
          slug: 'community-charter',
          title: { en: 'Duplicate Charter' },
        });
      expect(dupRes.status).toBe(409);

      const createAudit = await ActivityLog.findOne({
        action: 'page.create',
        resourceId: created.id,
      });
      expect(createAudit).not.toBeNull();
      expect(createAudit.metadata.slug).toBe('community-charter');
    });
  });

  describe('PATCH /api/pages/:id, Lifecycle Transitions, Concurrency & DELETE', () => {
    it('supports partial updates, strict lifecycle transitions, completeness checks, system-page protection, soft deletion, concurrency, and rollback', async () => {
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

      const superToken = await loginAs('super@mandal.test', 'SuperPassword!123');
      const contentToken = await loginAs('content@mandal.test', 'ContentPassword!123');

      const { page: aboutPage } = await seedDefaultAboutPage();

      // Create custom draft page with incomplete Gujarati fields and 1 initiative.
      const createRes = await request(app)
        .post('/api/pages')
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
          slug: 'fellowship-notes',
          title: { en: 'Fellowship Notes', gu: '' },
          introduction: { en: 'Fellowship overview', gu: '' },
          initiatives: [
            {
              key: 'youth-wing',
              title: { en: 'Youth Fellowship', gu: '' },
              description: { en: 'Mentorship activities', gu: 'માર્ગદર્શન પ્રવૃત્તિઓ' },
            },
          ],
        });
      const customId = createRes.body.data.page.id;

      // Reject internal/forbidden fields on PATCH.
      for (const badBody of [
        {},
        { expectedVersion: 0 },
        { isSystem: false },
        { isDeleted: true },
        { publishedAt: new Date().toISOString() },
        { createdBy: '507f1f77bcf86cd799439011' },
      ]) {
        const res = await request(app)
          .patch(`/api/pages/${customId}`)
          .set('Authorization', `Bearer ${contentToken}`)
          .send(badBody);
        expect(res.status).toBe(400);
      }

      // Cannot publish while Gujarati title/introduction/initiative title missing -> 400.
      const incompletePublish = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ status: 'published' });
      expect(incompletePublish.status).toBe(400);
      expect((await request(app).get('/api/pages/public/fellowship-notes')).status).toBe(404);

      // Invalid transition draft -> unpublished rejected.
      const badTransition = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ status: 'unpublished' });
      expect(badTransition.status).toBe(400);

      // Partial update preserves existing English title/introduction and existing initiatives when omitted.
      const partialRes = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
          title: { gu: 'સહયોગ નોંધ' },
          introduction: { gu: 'સહયોગ પરિચય' },
        });
      expect(partialRes.status).toBe(200);
      expect(partialRes.body.data.page.title).toEqual({
        en: 'Fellowship Notes',
        gu: 'સહયોગ નોંધ',
      });
      expect(partialRes.body.data.page.introduction).toEqual({
        en: 'Fellowship overview',
        gu: 'સહયોગ પરિચય',
      });
      expect(partialRes.body.data.page.initiatives).toHaveLength(1);

      // Still fails publishing because initiative Gujarati title is blank!
      const badInitPublish = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ status: 'published' });
      expect(badInitPublish.status).toBe(400);

      // Complete initiative translations and publish -> succeeds and becomes visible publicly.
      const publishRes = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({
          status: 'published',
          initiatives: [
            {
              key: 'youth-wing',
              title: { en: 'Youth Fellowship', gu: 'યુવા સહયોગ' },
              description: { en: 'Mentorship activities', gu: 'માર્ગદર્શન પ્રવૃત્તિઓ' },
            },
          ],
        });
      expect(publishRes.status).toBe(200);
      expect(publishRes.body.data.page.status).toBe('published');
      expect(publishRes.body.data.page.publishedAt).toBeTruthy();
      expect((await request(app).get('/api/pages/public/fellowship-notes')).status).toBe(200);

      // Unpublish -> preserves content, immediately 404 publicly.
      const unpubRes = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ status: 'unpublished' });
      expect(unpubRes.status).toBe(200);
      expect(unpubRes.body.data.page.status).toBe('unpublished');
      expect(unpubRes.body.data.page.title.en).toBe('Fellowship Notes');
      expect((await request(app).get('/api/pages/public/fellowship-notes')).status).toBe(404);

      // Archive -> preserves content, remains 404 publicly.
      const archiveRes = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ status: 'archived' });
      expect(archiveRes.status).toBe(200);
      expect(archiveRes.body.data.page.status).toBe('archived');
      expect((await request(app).get('/api/pages/public/fellowship-notes')).status).toBe(404);

      // Cannot jump directly archived -> published (400).
      expect(
        (
          await request(app)
            .patch(`/api/pages/${customId}`)
            .set('Authorization', `Bearer ${contentToken}`)
            .send({ status: 'published' })
        ).status
      ).toBe(400);

      // Restore archived -> unpublished (must remain hidden publicly and log page.restore).
      const restoreRes = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`)
        .send({ status: 'unpublished' });
      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body.data.page.status).toBe('unpublished');
      expect((await request(app).get('/api/pages/public/fellowship-notes')).status).toBe(404);

      const lifecycleLogs = await ActivityLog.find({ resourceId: customId }).sort({
        createdAt: 1,
      });
      expect(lifecycleLogs.map((l) => l.action)).toEqual([
        'page.create',
        'page.update',
        'page.publish',
        'page.unpublish',
        'page.archive',
        'page.restore',
      ]);

      // About-specific publishing completeness & slug/delete protections.
      const breakAbout = await request(app)
        .patch(`/api/pages/${aboutPage._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ vision: { gu: '' }, status: 'published' });
      expect(breakAbout.status).toBe(400);

      const renameAbout = await request(app)
        .patch(`/api/pages/${aboutPage._id}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ slug: 'renamed-about' });
      expect(renameAbout.status).toBe(409);

      const deleteAbout = await request(app)
        .delete(`/api/pages/${aboutPage._id}`)
        .set('Authorization', `Bearer ${superToken}`);
      expect(deleteAbout.status).toBe(409);
      const aboutDb = await Page.findById(aboutPage._id);
      expect(aboutDb.isDeleted).toBe(false);

      // Custom system page protected from DELETE too.
      const sysCustom = await Page.create({
        slug: 'sys-custom',
        isSystem: true,
        status: 'draft',
        title: { en: 'Sys Custom' },
      });
      expect(
        (
          await request(app)
            .delete(`/api/pages/${sysCustom._id}`)
            .set('Authorization', `Bearer ${superToken}`)
        ).status
      ).toBe(409);

      // Concurrent disjoint updates without expectedVersion preserve both fields -> zero lost updates;
      // concurrent updates sharing expectedVersion produce [200, 409].
      const currentVersion = restoreRes.body.data.page.version;
      const [c1, c2] = await Promise.all([
        request(app)
          .patch(`/api/pages/${customId}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ subtitle: { en: 'Parallel EN' } }),
        request(app)
          .patch(`/api/pages/${customId}`)
          .set('Authorization', `Bearer ${contentToken}`)
          .send({ subtitle: { gu: 'સમાંતર GU' } }),
      ]);
      expect(c1.status).toBe(200);
      expect(c2.status).toBe(200);
      const afterParallel = await Page.findById(customId);
      expect(afterParallel.version).toBe(currentVersion + 2);
      expect(afterParallel.subtitle).toEqual({
        en: 'Parallel EN',
        gu: 'સમાંતર GU',
      });

      const [occA, occB] = await Promise.all([
        request(app)
          .patch(`/api/pages/${customId}`)
          .set('Authorization', `Bearer ${superToken}`)
          .send({ expectedVersion: afterParallel.version, values: { en: 'Values A' } }),
        request(app)
          .patch(`/api/pages/${customId}`)
          .set('Authorization', `Bearer ${contentToken}`)
          .send({ expectedVersion: afterParallel.version, values: { en: 'Values B' } }),
      ]);
      expect([occA.status, occB.status].sort((a, b) => a - b)).toEqual([200, 409]);

      // Transaction rollback when ActivityLog fails.
      const beforeRollback = await Page.findById(customId);
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const origCreate = ActivityLog.create.bind(ActivityLog);
      vi.spyOn(ActivityLog, 'create').mockImplementationOnce(async (docs, opts) => {
        if (Array.isArray(docs) && docs[0]?.resourceType === 'page') {
          throw new Error('Simulated page audit failure');
        }
        return origCreate(docs, opts);
      });
      const rollbackRes = await request(app)
        .patch(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${superToken}`)
        .send({ values: { gu: 'Should Rollback' } });
      expect(rollbackRes.status).toBe(500);
      errSpy.mockRestore();
      vi.restoreAllMocks();

      const afterRollback = await Page.findById(customId);
      expect(afterRollback.version).toBe(beforeRollback.version);
      expect(afterRollback.values.gu).toBe(beforeRollback.values.gu);

      // Soft-delete eligible ordinary page -> deleted cleanly, hidden from detail & public, logged.
      const deleteCustom = await request(app)
        .delete(`/api/pages/${customId}`)
        .set('Authorization', `Bearer ${contentToken}`);
      expect(deleteCustom.status).toBe(200);
      expect(deleteCustom.body.data.page.isDeleted).toBe(true);
      expect(deleteCustom.body.data.page.status).toBe('archived');
      expect(
        (
          await request(app)
            .get(`/api/pages/${customId}`)
            .set('Authorization', `Bearer ${contentToken}`)
        ).status
      ).toBe(404);
      expect((await request(app).get('/api/pages/public/fellowship-notes')).status).toBe(404);

      const deleteAudit = await ActivityLog.findOne({
        action: 'page.delete',
        resourceId: customId,
      });
      expect(deleteAudit).not.toBeNull();

      // Existing Page query guards remain enforced at Mongoose level.
      await expect(
        Page.updateOne({ slug: 'about' }, { $set: { isDeleted: true } })
      ).rejects.toThrow();
      await expect(Page.deleteOne({ slug: 'about' })).rejects.toThrow();
    });
  });
});
