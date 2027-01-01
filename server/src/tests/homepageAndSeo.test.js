import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { Page } from '../models/Page.js';
import { seedDefaultAboutPage, seedDefaultSiteSettings } from '../scripts/seed.js';
import {
  createIsolatedApp,
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

describe('Workstream 4 Homepage & SEO CMS Integration', () => {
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

  it('persists bilingual Homepage layout/copy and Site/Page SEO metadata without leaking publicId publicly', async () => {
    await seedDefaultSiteSettings();
    await seedDefaultAboutPage();

    await createTestAdmin({
      email: 'super@mandal.test',
      password: 'StrongPassword!123',
      roleId: roles[SYSTEM_ROLES.SUPER_ADMIN]._id,
    });
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'super@mandal.test',
      password: 'StrongPassword!123',
    });
    const token = loginRes.body.data.accessToken;

    const patchRes = await request(app)
      .patch('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        homepage: {
          heroTitle: { en: 'Dynamic Heritage Hero', gu: 'ગતિશીલ વારસો' },
          sectionsVisibility: { events: false },
          sectionOrder: [
            'announcements',
            'leadership',
            'gallery',
            'contactSummary',
            'events',
          ],
        },
        seo: {
          defaultMetaTitle: { en: 'Official Mandal Site', gu: 'સત્તાવાર વેબસાઇટ' },
          ogImage: {
            url: 'https://res.cloudinary.com/demo/image/upload/v1/og-main.png',
            publicId: 'shree-umreth-mandal/banners/private-og-id',
            alt: { en: 'OG Cover', gu: 'OG કવર' },
          },
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.settings.seo.ogImage.publicId).toBe(
      'shree-umreth-mandal/banners/private-og-id'
    );

    const publicSettingsRes = await request(app).get('/api/settings/public');
    expect(publicSettingsRes.status).toBe(200);
    const pubSettings = publicSettingsRes.body.data.settings;
    expect(pubSettings.homepage.heroTitle.en).toBe('Dynamic Heritage Hero');
    expect(pubSettings.homepage.sectionsVisibility.events).toBe(false);
    expect(pubSettings.homepage.sectionOrder[0]).toBe('announcements');
    expect(pubSettings.seo.defaultMetaTitle.gu).toBe('સત્તાવાર વેબસાઇટ');
    expect(pubSettings.seo.ogImage.url).toBe(
      'https://res.cloudinary.com/demo/image/upload/v1/og-main.png'
    );
    expect(pubSettings.seo.ogImage.publicId).toBeUndefined();

    // Per-page SEO updates & public exposure
    const aboutDoc = await Page.findOne({ slug: 'about', isDeleted: false });
    const pagePatch = await request(app)
      .patch(`/api/pages/${aboutDoc._id.toString()}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        status: 'published',
        seo: {
          metaTitle: { en: 'About Mandal SEO', gu: 'અમારા વિશે SEO' },
          ogImage: {
            url: 'https://res.cloudinary.com/demo/image/upload/v1/about-og.png',
            publicId: 'shree-umreth-mandal/banners/private-about-og',
          },
        },
      });
    expect(pagePatch.status).toBe(200);

    const pubAbout = await request(app).get('/api/pages/public/about');
    expect(pubAbout.status).toBe(200);
    expect(pubAbout.body.data.page.seo.metaTitle.en).toBe('About Mandal SEO');
    expect(pubAbout.body.data.page.seo.ogImage.publicId).toBeUndefined();
  });
});
