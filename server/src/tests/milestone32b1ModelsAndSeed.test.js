import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { Enquiry, ENQUIRY_STATUSES } from '../models/Enquiry.js';
import { Page } from '../models/Page.js';
import { Setting } from '../models/Setting.js';
import {
  seedDefaultAboutPage,
  seedDefaultSiteSettings,
} from '../scripts/seed.js';
import {
  createTestAdmin,
  resetTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from './testDb.js';

describe('Milestone 3.2B.1 Setting, Page, and Enquiry Models & Safe Seeding', () => {
  let roles;

  beforeAll(async () => {
    await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  beforeEach(async () => {
    roles = await resetTestDatabase();
  });

  describe('Setting model', () => {
    it('enforces singleton key uniqueness, null media defaults, bilingual structure, and HTTP(S) URL validation', async () => {
      const created = await Setting.create({
        mandalName: {
          en: 'Shree Umreth Khadayta Mitra Mandal',
          gu: 'શ્રી ઉમરેઠ ખડાયતા મિત્ર મંડળ',
        },
      });

      expect(created.key).toBe('site_settings');
      expect(created.officialLogo.url).toBeNull();
      expect(created.heroBanner.url).toBeNull();
      expect(created.aboutImage.url).toBeNull();
      expect(created.bannerImages.heritage.url).toBeNull();
      expect(created.bannerImages.diyas.url).toBeNull();
      expect(created.contact.email).toBeNull();
      expect(created.contact.googleMapsUrl).toBeNull();
      expect(created.establishmentYear.en).toBeNull();

      // Rejects invalid key and duplicate singleton document.
      await expect(Setting.create({ key: 'other_settings' })).rejects.toThrow();
      await expect(Setting.create({ key: 'site_settings' })).rejects.toMatchObject(
        { code: 11000 }
      );

      // Immutable key cannot be overwritten on save.
      created.key = 'other_settings';
      await created.save();
      const reloaded = await Setting.findById(created._id);
      expect(reloaded.key).toBe('site_settings');

      // Rejects non-HTTP(S) URLs and malformed email.
      await expect(
        Setting.validate({
          officialLogo: { url: 'javascript:alert(1)' },
        })
      ).rejects.toThrow();
      await expect(
        Setting.validate({
          contact: { googleMapsUrl: 'data:text/html,<script>1</script>' },
        })
      ).rejects.toThrow();
      await expect(
        Setting.validate({
          contact: {
            socialLinks: [{ label: 'Web', url: 'ftp://example.com/file' }],
          },
        })
      ).rejects.toThrow();
      await expect(
        Setting.validate({
          contact: { email: 'not-an-email' },
        })
      ).rejects.toThrow();

      // Accepts valid HTTP(S) URLs and bilingual contact info.
      reloaded.heroBanner = {
        url: 'https://res.cloudinary.com/example/image/upload/hero.webp',
        publicId: 'shree-umreth-mandal/banners/hero',
        alt: { en: 'Mandal Hall', gu: 'મંડળ હોલ' },
      };
      reloaded.contact.googleMapsUrl = 'https://maps.google.com/?q=Umreth';
      reloaded.contact.socialLinks = [
        { label: 'Website', url: 'https://example.org/mandal' },
      ];
      await reloaded.save();
      expect(reloaded.heroBanner.url).toBe(
        'https://res.cloudinary.com/example/image/upload/hero.webp'
      );
    });
  });

  describe('Page model', () => {
    it('enforces slug rules, partial unique index with deleted-slug reuse, publishing completeness, and core About protection', async () => {
      // Invalid slugs rejected.
      await expect(
        Page.create({
          slug: 'Invalid Slug!',
          title: { en: 'Bad Slug' },
        })
      ).rejects.toThrow();
      await expect(
        Page.create({
          slug: 'a',
          title: { en: 'Too Short' },
        })
      ).rejects.toThrow();

      // Draft allows incomplete bilingual body, while published rejects incomplete bilingual content.
      const draftCustom = await Page.create({
        slug: 'heritage-note',
        title: { en: 'Heritage Note' },
        status: 'draft',
      });
      expect(draftCustom.status).toBe('draft');
      expect(draftCustom.isDeleted).toBe(false);

      // Duplicate active slug rejected.
      await expect(
        Page.create({
          slug: 'heritage-note',
          title: { en: 'Duplicate Active Note' },
        })
      ).rejects.toMatchObject({ code: 11000 });

      // Invalid publishing rejected (missing gu title + introduction).
      draftCustom.status = 'published';
      await expect(draftCustom.save()).rejects.toThrow();

      // Complete bilingual content publishes cleanly.
      draftCustom.title.gu = 'વારસા નોંધ';
      draftCustom.introduction = {
        en: 'Community heritage overview.',
        gu: 'સામાજિક વારસાનો પરિચય.',
      };
      draftCustom.publishedAt = new Date();
      await draftCustom.save();
      expect(draftCustom.status).toBe('published');

      // Soft deletion frees slug for reuse by a new active page.
      draftCustom.isDeleted = true;
      draftCustom.deletedAt = new Date();
      draftCustom.status = 'archived';
      await draftCustom.save();

      const reusedSlugPage = await Page.create({
        slug: 'heritage-note',
        title: { en: 'New Heritage Note', gu: 'નવી વારસા નોંધ' },
        introduction: { en: 'Fresh intro.', gu: 'નવો પરિચય.' },
        status: 'published',
      });
      expect(reusedSlugPage.slug).toBe('heritage-note');
      expect(reusedSlugPage.isDeleted).toBe(false);

      // About page completeness requires core pillars when published, and protects against soft/hard deletion.
      const aboutPage = await Page.create({
        slug: 'about',
        isSystem: true,
        status: 'draft',
        title: { en: 'About Us', gu: 'અમારા વિશે' },
        introduction: { en: 'Intro', gu: 'પરિચય' },
      });
      aboutPage.status = 'published';
      await expect(aboutPage.save()).rejects.toThrow();

      aboutPage.status = 'draft';
      aboutPage.isDeleted = true;
      await expect(aboutPage.save()).rejects.toThrow('Core system pages cannot be deleted.');

      aboutPage.isDeleted = false;
      await expect(aboutPage.deleteOne()).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
    });
  });

  describe('Enquiry model', () => {
    it('validates fields/enums, populates hidden hashes, excludes sensitive metadata by default, and tracks assignee', async () => {
      const contentAdmin = await createTestAdmin({
        email: 'content@mandal.test',
        password: 'ContentPassword!123',
        roleId: roles[SYSTEM_ROLES.CONTENT_ADMIN]._id,
      });

      await expect(
        Enquiry.create({
          fullName: 'A',
          email: 'bad-email',
          subject: 'Hi',
          message: 'Too short',
        })
      ).rejects.toThrow();

      await expect(
        Enquiry.create({
          fullName: 'Valid Sender',
          email: 'sender@example.org',
          subject: 'General Question',
          message: 'Valid length message body for enquiry.',
          status: 'unknown_status',
        })
      ).rejects.toThrow();

      const created = await Enquiry.create({
        fullName: 'Test Enquiry Sender',
        email: 'TestSender@Example.TEST',
        phone: '+91 00000 00001',
        subject: 'Sample Community Inquiry',
        message: 'Sample test enquiry message body for schema validation.',
        handledBy: contentAdmin._id,
        ipAddress: '203.0.113.10',
      });

      expect(ENQUIRY_STATUSES).toEqual(['new', 'in_review', 'resolved', 'archived']);
      expect(created.email).toBe('testsender@example.test');
      expect(created.status).toBe('new');

      const enquiryIndexes = await Enquiry.collection.indexes();
      expect(enquiryIndexes.map((idx) => idx.name).sort()).toEqual([
        '_id_',
        'createdAt_-1',
        'handledBy_1_status_1',
        'status_1_createdAt_-1',
        'submissionHash_1_createdAt_-1',
      ]);

      // JSON serialization omits submissionHash and ipAddress.
      const serialized = created.toJSON();
      expect(serialized.submissionHash).toBeUndefined();
      expect(serialized.ipAddress).toBeUndefined();

      // Default queries exclude submissionHash and ipAddress.
      const fetchedDefault = await Enquiry.findById(created._id).populate(
        'handledBy',
        'fullName email'
      );
      expect(fetchedDefault.submissionHash).toBeUndefined();
      expect(fetchedDefault.ipAddress).toBeUndefined();
      expect(fetchedDefault.handledBy.email).toBe('content@mandal.test');

      // Explicit select reveals stored internal fingerprint and IP.
      const fetchedWithSecrets = await Enquiry.findById(created._id).select(
        '+submissionHash +ipAddress'
      );
      expect(fetchedWithSecrets.submissionHash).toMatch(/^[a-f0-9]{64}$/);
      expect(fetchedWithSecrets.ipAddress).toBe('203.0.113.10');
    });
  });

  describe('Safe initial seeding', () => {
    it('creates site_settings and draft About page idempotently without overwriting edits', async () => {
      const firstSettings = await seedDefaultSiteSettings();
      const firstAbout = await seedDefaultAboutPage();

      expect(firstSettings.created).toBe(true);
      expect(firstSettings.reason).toBe('created');
      expect(firstSettings.settings.key).toBe('site_settings');
      expect(firstSettings.settings.officialLogo.url).toBeNull();
      expect(firstSettings.settings.heroBanner.url).toBeNull();
      expect(firstSettings.settings.contact.email).toBeNull();
      expect(firstSettings.settings.contact.address.en).toBe(
        'Pending official verification from the Mandal'
      );

      expect(firstAbout.created).toBe(true);
      expect(firstAbout.reason).toBe('created');
      expect(firstAbout.page.slug).toBe('about');
      expect(firstAbout.page.status).toBe('draft');
      expect(firstAbout.page.isSystem).toBe(true);
      expect(firstAbout.page.initiatives).toHaveLength(3);

      // Second execution creates zero duplicates.
      const secondSettings = await seedDefaultSiteSettings();
      const secondAbout = await seedDefaultAboutPage();
      expect(secondSettings.created).toBe(false);
      expect(secondSettings.reason).toBe('settings_exist');
      expect(secondAbout.created).toBe(false);
      expect(secondAbout.reason).toBe('about_page_exists');
      expect(await Setting.countDocuments({})).toBe(1);
      expect(await Page.countDocuments({ slug: 'about' })).toBe(1);

      // Simulate admin edits and verify re-seeding does not overwrite them.
      await Setting.findOneAndUpdate(
        { key: 'site_settings' },
        {
          $set: {
            'contact.email': 'edited-office@mandal.test',
            'establishmentYear.en': 'Verified Year Placeholder',
          },
        }
      );
      await Page.findOneAndUpdate(
        { slug: 'about', isDeleted: false },
        {
          $set: {
            status: 'published',
            'introduction.en': 'Updated official introduction.',
          },
        }
      );

      await seedDefaultSiteSettings();
      await seedDefaultAboutPage();

      const afterSettings = await Setting.findOne({ key: 'site_settings' });
      const afterAbout = await Page.findOne({ slug: 'about', isDeleted: false });

      expect(afterSettings.contact.email).toBe('edited-office@mandal.test');
      expect(afterSettings.establishmentYear.en).toBe('Verified Year Placeholder');
      expect(afterAbout.status).toBe('published');
      expect(afterAbout.introduction.en).toBe('Updated official introduction.');
    });
  });
});
