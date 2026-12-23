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
import { Setting } from '../models/Setting.js';
import { seedDefaultSiteSettings } from '../scripts/seed.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

describe('Milestone 3.2B.2 Website Settings API (/api/settings)', () => {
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

  describe('GET /api/settings/public', () => {
    it('returns safe fallback defaults without auth when settings are unseeded and excludes private fields when seeded', async () => {
      // Unseeded fallback: no auth required, null media defaults, unverified year omitted (null).
      const unseededRes = await request(app).get('/api/settings/public');
      expect(unseededRes.status).toBe(200);
      expect(unseededRes.body.success).toBe(true);

      const unseeded = unseededRes.body.data.settings;
      expect(unseeded.mandalName.en).toBe('Shree Umreth Khadayta Mitra Mandal');
      expect(unseeded.tagline.gu).toBeTruthy();
      expect(unseeded.establishmentYear).toBeNull();
      expect(unseeded.officialLogo.url).toBeNull();
      expect(unseeded.heroBanner.url).toBeNull();
      expect(unseeded.aboutImage.url).toBeNull();
      expect(unseeded.bannerImages.heritage.url).toBeNull();
      expect(unseeded.bannerImages.diyas.url).toBeNull();
      expect(unseeded.contact.email).toBeNull();
      expect(unseeded.contact.googleMapsUrl).toBeNull();
      expect(unseeded.contact.socialLinks).toEqual([]);

      // Private / internal fields never exposed publicly.
      expect(unseeded.updatedBy).toBeUndefined();
      expect(unseeded.key).toBeUndefined();
      expect(unseeded.version).toBeUndefined();
      expect(unseeded._id).toBeUndefined();
      expect(unseeded.createdAt).toBeUndefined();
      expect(unseeded.updatedAt).toBeUndefined();
      expect(unseeded.officialLogo.publicId).toBeUndefined();
      expect(unseeded.heroBanner.publicId).toBeUndefined();

      // Seed defaults and add publicId + updatedBy; verify public serializer strips them
      // and hides unverified placeholder establishmentYear.
      await seedDefaultSiteSettings();
      await Setting.findOneAndUpdate(
        { key: 'site_settings' },
        {
          $set: {
            'heroBanner.url': 'https://cdn.example.test/hero.webp',
            'heroBanner.publicId': 'shree-umreth-mandal/banners/hero-private-id',
          },
        }
      );

      const seededRes = await request(app).get('/api/settings/public');
      expect(seededRes.status).toBe(200);
      const seeded = seededRes.body.data.settings;
      expect(seeded.heroBanner.url).toBe('https://cdn.example.test/hero.webp');
      expect(seeded.heroBanner.publicId).toBeUndefined();
      expect(seeded.officialLogo.url).toBeNull();
      expect(seeded.establishmentYear).toBeNull();
      expect(seeded.updatedBy).toBeUndefined();
      expect(seeded.key).toBeUndefined();
      expect(seeded.version).toBeUndefined();

      // Verified establishmentYear becomes visible publicly.
      await Setting.findOneAndUpdate(
        { key: 'site_settings' },
        {
          $set: {
            establishmentYear: { en: 'Sample Verified 19XX', gu: 'નમૂનો ૧૯XX' },
          },
        }
      );
      const verifiedYearRes = await request(app).get('/api/settings/public');
      expect(verifiedYearRes.status).toBe(200);
      expect(verifiedYearRes.body.data.settings.establishmentYear).toEqual({
        en: 'Sample Verified 19XX',
        gu: 'નમૂનો ૧૯XX',
      });
    });
  });

  describe('GET /api/settings (Admin)', () => {
    it('enforces authentication and Super Admin RBAC and returns complete administrative view', async () => {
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

      // 401 when unauthenticated, 403 for non-Super Admins.
      expect((await request(app).get('/api/settings')).status).toBe(401);
      expect(
        (
          await request(app)
            .get('/api/settings')
            .set('Authorization', `Bearer ${contentToken}`)
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .get('/api/settings')
            .set('Authorization', `Bearer ${eventsToken}`)
        ).status
      ).toBe(403);

      // 404 when settings singleton does not exist yet.
      const missingRes = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${superToken}`);
      expect(missingRes.status).toBe(404);

      await seedDefaultSiteSettings();

      const adminRes = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${superToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.settings.key).toBe('site_settings');
      expect(adminRes.body.data.settings.version).toBe(0);
      expect(adminRes.body.data.settings.officialLogo).toEqual({
        url: null,
        publicId: null,
        alt: {
          en: 'Shree Umreth Khadayta Mitra Mandal',
          gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
        },
      });
    });
  });

  describe('PATCH /api/settings', () => {
    it('enforces RBAC, strict validation, partial nested/media/social preservation, and singleton immutability', async () => {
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

      const superToken = await loginAs('super@mandal.test', 'SuperPassword!123');
      const contentToken = await loginAs('content@mandal.test', 'ContentPassword!123');
      const eventsToken = await loginAs('events@mandal.test', 'EventsPassword!123');

      // 401 & 403 rejections.
      expect(
        (
          await request(app)
            .patch('/api/settings')
            .send({ contact: { email: 'x@mandal.test' } })
        ).status
      ).toBe(401);
      expect(
        (
          await request(app)
            .patch('/api/settings')
            .set('Authorization', `Bearer ${contentToken}`)
            .send({ contact: { email: 'x@mandal.test' } })
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch('/api/settings')
            .set('Authorization', `Bearer ${eventsToken}`)
            .send({ contact: { email: 'x@mandal.test' } })
        ).status
      ).toBe(403);

      // 404 when unseeded.
      expect(
        (
          await request(app)
            .patch('/api/settings')
            .set('Authorization', `Bearer ${superToken}`)
            .send({ contact: { email: 'x@mandal.test' } })
        ).status
      ).toBe(404);

      await seedDefaultSiteSettings();

      // Rejects empty payloads, unknown fields, client key/updatedBy/version spoofing,
      // invalid URLs, credential URLs, and bad emails.
      const invalidPayloads = [
        {},
        { expectedVersion: 0 },
        { contact: {} },
        { unknownField: 'bad' },
        { key: 'other_settings', 'contact': { email: 'a@mandal.test' } },
        { updatedBy: superAdmin._id.toString(), contact: { email: 'a@mandal.test' } },
        { version: 99, contact: { email: 'a@mandal.test' } },
        { officialLogo: { url: 'javascript:alert(1)' } },
        { heroBanner: { url: 'data:text/html,xss' } },
        { aboutImage: { url: 'https://user:pass@example.test/about.webp' } },
        { contact: { googleMapsUrl: 'ftp://example.test/map' } },
        { contact: { email: 'invalid-email' } },
        {
          contact: {
            socialLinks: [
              { label: 'Bad', url: 'https://admin:secret@social.example.test' },
            ],
          },
        },
      ];

      for (const payload of invalidPayloads) {
        const badRes = await request(app)
          .patch('/api/settings')
          .set('Authorization', `Bearer ${superToken}`)
          .send(payload);
        expect(badRes.status).toBe(400);
      }

      // 1. Partial bilingual update: contact.address.en preserves contact.address.gu & other fields.
      const addrEnRes = await request(app)
        .patch('/api/settings')
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          contact: {
            address: { en: 'Sample Station Road, Umreth' },
            socialLinks: [
              { label: 'Facebook', url: 'https://example.test/fb' },
              { label: 'YouTube', url: 'https://example.test/yt' },
            ],
          },
          heroBanner: {
            url: 'https://cdn.example.test/hero-v1.webp',
            publicId: 'shree-umreth-mandal/banners/hero-v1',
          },
        });
      expect(addrEnRes.status).toBe(200);
      expect(addrEnRes.body.data.settings.version).toBe(1);
      expect(addrEnRes.body.data.settings.contact.address).toEqual({
        en: 'Sample Station Road, Umreth',
        gu: 'મંડળ તરફથી સત્તાવાર ચકાસણી બાકી',
      });
      expect(addrEnRes.body.data.settings.updatedBy.email).toBe('super@mandal.test');

      // 2. Updating one social link via socialLinksPatch preserves unrelated links,
      // and updating aboutImage preserves heroBanner and officialLogo.
      const partialRes = await request(app)
        .patch('/api/settings')
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          contact: {
            socialLinksPatch: {
              upsert: [
                {
                  targetLabel: 'Facebook',
                  label: 'Facebook Page',
                  url: 'https://example.test/fb-official',
                },
                {
                  label: 'Instagram',
                  url: 'https://example.test/ig',
                },
              ],
            },
          },
          aboutImage: {
            url: 'https://cdn.example.test/about-v1.webp',
            alt: { en: 'Mandal Heritage Building' },
          },
        });

      expect(partialRes.status).toBe(200);
      expect(partialRes.body.data.settings.version).toBe(2);
      expect(partialRes.body.data.settings.contact.socialLinks).toEqual([
        { label: 'Facebook Page', url: 'https://example.test/fb-official' },
        { label: 'YouTube', url: 'https://example.test/yt' },
        { label: 'Instagram', url: 'https://example.test/ig' },
      ]);
      expect(partialRes.body.data.settings.heroBanner.url).toBe(
        'https://cdn.example.test/hero-v1.webp'
      );
      expect(partialRes.body.data.settings.officialLogo.url).toBeNull();
      expect(partialRes.body.data.settings.aboutImage).toEqual({
        url: 'https://cdn.example.test/about-v1.webp',
        publicId: null,
        alt: { en: 'Mandal Heritage Building', gu: 'અમારા વિશે' },
      });

      // 3. Removing one social link and resetting a media URL to null preserves remaining links & slots.
      const removeLinkRes = await request(app)
        .patch('/api/settings')
        .set('Authorization', `Bearer ${superToken}`)
        .send({
          contact: {
            socialLinksPatch: {
              removeLabels: ['YouTube'],
            },
          },
          heroBanner: { url: null, publicId: null },
        });
      expect(removeLinkRes.status).toBe(200);
      expect(removeLinkRes.body.data.settings.contact.socialLinks).toEqual([
        { label: 'Facebook Page', url: 'https://example.test/fb-official' },
        { label: 'Instagram', url: 'https://example.test/ig' },
      ]);
      expect(removeLinkRes.body.data.settings.heroBanner.url).toBeNull();
      expect(removeLinkRes.body.data.settings.aboutImage.url).toBe(
        'https://cdn.example.test/about-v1.webp'
      );

      // Verify persisted MongoDB state & ActivityLog audit record.
      const persisted = await Setting.findOne({ key: 'site_settings' });
      expect(persisted.key).toBe('site_settings');
      expect(persisted.version).toBe(3);
      expect(persisted.contact.address.en).toBe('Sample Station Road, Umreth');
      expect(persisted.contact.address.gu).toBe('મંડળ તરફથી સત્તાવાર ચકાસણી બાકી');
      expect(persisted.contact.socialLinks).toHaveLength(2);

      const auditLogs = await ActivityLog.find({ action: 'settings.update' }).sort({
        createdAt: 1,
      });
      expect(auditLogs).toHaveLength(3);
      expect(auditLogs[1].resourceType).toBe('setting');
      expect(auditLogs[1].resourceId).toBe('site_settings');
      expect(auditLogs[1].metadata.previousVersion).toBe(1);
      expect(auditLogs[1].metadata.newVersion).toBe(2);
      expect(auditLogs[1].metadata.updatedFields).toEqual(
        expect.arrayContaining([
          'contact.socialLinks',
          'aboutImage.url',
          'aboutImage.alt.en',
        ])
      );

      // Existing Setting model middleware guards remain intact.
      await expect(
        Setting.updateOne({ key: 'site_settings' }, { $set: { key: 'tampered' } })
      ).rejects.toThrow();
      await expect(Setting.deleteMany({})).rejects.toThrow();
    });

    it('prevents lost updates under concurrent PATCH calls, detects expectedVersion conflicts, and rolls back on ActivityLog failure', async () => {
      await createTestAdmin({
        email: 'super1@mandal.test',
        password: 'SuperPassword!123',
        roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      });
      await createTestAdmin({
        email: 'super2@mandal.test',
        password: 'SuperPassword!123',
        roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
      });
      await seedDefaultSiteSettings();

      const token1 = await loginAs('super1@mandal.test', 'SuperPassword!123');
      const token2 = await loginAs('super2@mandal.test', 'SuperPassword!123');

      // 1. Concurrent disjoint PATCH requests without expectedVersion serialize cleanly -> zero lost updates.
      const [resEn, resGu] = await Promise.all([
        request(app)
          .patch('/api/settings')
          .set('Authorization', `Bearer ${token1}`)
          .send({ contact: { phone: { en: '+91 00000 11111' } } }),
        request(app)
          .patch('/api/settings')
          .set('Authorization', `Bearer ${token2}`)
          .send({ contact: { phone: { gu: '+૯૧ ૦૦૦૦૦ ૧૧૧૧૧' } } }),
      ]);

      expect(resEn.status).toBe(200);
      expect(resGu.status).toBe(200);

      const afterParallel = await Setting.findOne({ key: 'site_settings' });
      expect(afterParallel.version).toBe(2);
      expect(afterParallel.contact.phone).toEqual({
        en: '+91 00000 11111',
        gu: '+૯૧ ૦૦૦૦૦ ૧૧૧૧૧',
      });

      // 2. Concurrent PATCH requests carrying the same expectedVersion: 2 -> one wins (200), one gets 409 Conflict.
      const [occA, occB] = await Promise.all([
        request(app)
          .patch('/api/settings')
          .set('Authorization', `Bearer ${token1}`)
          .send({
            expectedVersion: 2,
            contact: { email: 'winner-a@mandal.test' },
          }),
        request(app)
          .patch('/api/settings')
          .set('Authorization', `Bearer ${token2}`)
          .send({
            expectedVersion: 2,
            contact: { email: 'winner-b@mandal.test' },
          }),
      ]);

      const occStatuses = [occA.status, occB.status].sort((a, b) => a - b);
      expect(occStatuses).toEqual([200, 409]);

      const afterOcc = await Setting.findOne({ key: 'site_settings' });
      expect(afterOcc.version).toBe(3);
      const expectedWinnerEmail =
        occA.status === 200 ? 'winner-a@mandal.test' : 'winner-b@mandal.test';
      expect(afterOcc.contact.email).toBe(expectedWinnerEmail);

      // 3. Transaction rollback consistency: ActivityLog failure aborts the Setting update.
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const originalCreate = ActivityLog.create.bind(ActivityLog);
      const auditFailSpy = vi
        .spyOn(ActivityLog, 'create')
        .mockImplementationOnce(async (docs, options) => {
          if (Array.isArray(docs) && docs[0]?.action === 'settings.update') {
            throw new Error('Simulated audit failure');
          }
          return originalCreate(docs, options);
        });

      const txFailRes = await request(app)
        .patch('/api/settings')
        .set('Authorization', `Bearer ${token1}`)
        .send({ contact: { email: 'rolled-back@mandal.test' } });
      expect(txFailRes.status).toBe(500);

      auditFailSpy.mockRestore();
      errSpy.mockRestore();

      const afterRollback = await Setting.findOne({ key: 'site_settings' });
      expect(afterRollback.version).toBe(3);
      expect(afterRollback.contact.email).toBe(expectedWinnerEmail);
    });
  });
});
