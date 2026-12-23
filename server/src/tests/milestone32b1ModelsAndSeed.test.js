import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import {
  computeEnquirySubmissionHash,
  Enquiry,
  ENQUIRY_STATUSES,
} from '../models/Enquiry.js';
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

      // Simulate admin edits using supported document save flow and verify re-seeding does not overwrite them.
      await Setting.findOneAndUpdate(
        { key: 'site_settings' },
        {
          $set: {
            'contact.email': 'edited-office@mandal.test',
            'establishmentYear.en': 'Verified Year Placeholder',
          },
        }
      );
      const aboutDocToPublish = await Page.findOne({ slug: 'about', isDeleted: false });
      aboutDocToPublish.status = 'published';
      aboutDocToPublish.introduction.en = 'Updated official introduction.';
      aboutDocToPublish.publishedAt = new Date();
      await aboutDocToPublish.save();

      await seedDefaultSiteSettings();
      await seedDefaultAboutPage();

      const afterSettings = await Setting.findOne({ key: 'site_settings' });
      const afterAbout = await Page.findOne({ slug: 'about', isDeleted: false });

      expect(afterSettings.contact.email).toBe('edited-office@mandal.test');
      expect(afterSettings.establishmentYear.en).toBe('Verified Year Placeholder');
      expect(afterAbout.status).toBe('published');
      expect(afterAbout.introduction.en).toBe('Updated official introduction.');
    });

    it('handles concurrent seeding idempotently without duplicates', async () => {
      const [settingsRuns, aboutRuns] = await Promise.all([
        Promise.all([seedDefaultSiteSettings(), seedDefaultSiteSettings()]),
        Promise.all([seedDefaultAboutPage(), seedDefaultAboutPage()]),
      ]);

      expect(await Setting.countDocuments({ key: 'site_settings' })).toBe(1);
      expect(await Page.countDocuments({ slug: 'about', isDeleted: false })).toBe(1);
      expect(settingsRuns.every((r) => r.settings?.key === 'site_settings')).toBe(true);
      expect(aboutRuns.every((r) => r.page?.slug === 'about')).toBe(true);
    });
  });

  describe('Milestone 3.2B.1.1 Model-Level Security Hardening', () => {
    it('blocks hard/soft deletion, identity mutation, pipeline bypass, and query publication on Page while permitting ordinary page operations', async () => {
      const { page: aboutPage } = await seedDefaultAboutPage();
      const customSystemPage = await Page.create({
        slug: 'charter',
        isSystem: true,
        status: 'draft',
        title: { en: 'Charter', gu: 'નિયમાવલી' },
        introduction: { en: 'Charter intro', gu: 'પરિચય' },
      });
      const ordinaryPageA = await Page.create({
        slug: 'ordinary-a',
        status: 'draft',
        title: { en: 'Ordinary A' },
        subtitle: { en: 'Initial Sub', gu: 'શરૂઆત' },
      });
      const ordinaryPageB = await Page.create({
        slug: 'ordinary-b',
        status: 'draft',
        title: { en: 'Ordinary B' },
      });
      const ordinaryPageC = await Page.create({
        slug: 'ordinary-c',
        status: 'draft',
        title: { en: 'Ordinary C' },
      });

      // Document save cannot strip isSystem or change slug on protected pages.
      const loadedAbout = await Page.findById(aboutPage._id);
      loadedAbout.isSystem = false;
      loadedAbout.slug = 'renamed-about';
      await expect(loadedAbout.save()).rejects.toThrow();

      // Document and all query delete methods blocked for system/about & broad bulk filters.
      await expect(aboutPage.deleteOne()).rejects.toThrow('Core system pages cannot be deleted.');
      await expect(Page.deleteOne({ slug: 'about' })).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
      await expect(Page.deleteOne({ _id: customSystemPage._id })).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
      await expect(Page.deleteOne({})).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
      await expect(Page.deleteMany({ slug: 'about' })).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
      await expect(Page.deleteMany({})).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
      await expect(Page.findOneAndDelete({ slug: 'about' })).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
      await expect(Page.findByIdAndDelete(aboutPage._id)).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );
      await expect(Page.findByIdAndDelete(customSystemPage._id)).rejects.toThrow(
        'Core system pages cannot be deleted.'
      );

      // Query soft-delete, identity tampering, and pipeline mutations blocked.
      await expect(
        Page.updateOne({ slug: 'about' }, { $set: { isDeleted: true } })
      ).rejects.toThrow();
      await expect(
        Page.updateMany({ isSystem: true }, { isDeleted: true })
      ).rejects.toThrow();
      await expect(
        Page.findOneAndUpdate(
          { slug: 'about' },
          { $set: { isDeleted: true } },
          { new: true }
        )
      ).rejects.toThrow();
      await expect(
        Page.findByIdAndUpdate(aboutPage._id, { $unset: { isDeleted: '' } })
      ).rejects.toThrow();
      await expect(
        Page.updateOne({ slug: 'about' }, { $set: { slug: 'renamed-about' } })
      ).rejects.toThrow();
      await expect(
        Page.findOneAndUpdate(
          { _id: customSystemPage._id },
          { $set: { isSystem: false } }
        )
      ).rejects.toThrow();
      await expect(
        Page.updateOne({ _id: aboutPage._id }, [{ $set: { isDeleted: true } }])
      ).rejects.toThrow();
      await expect(
        Page.findOneAndUpdate(
          { _id: aboutPage._id },
          [{ $set: { isSystem: false, slug: 'hijacked' } }]
        )
      ).rejects.toThrow();
      await expect(
        Page.updateMany({ _id: aboutPage._id }, [{ $unset: 'isSystem' }])
      ).rejects.toThrow();
      await expect(
        Page.updateOne(
          { _id: aboutPage._id },
          [{ $replaceRoot: { newRoot: { slug: 'fake', title: { en: 'Fake' } } } }]
        )
      ).rejects.toThrow();

      // Query-based publishing rejected even with incomplete drafts or runValidators: true.
      await expect(
        Page.updateOne(
          { _id: ordinaryPageA._id },
          { $set: { status: 'published' } },
          { runValidators: true }
        )
      ).rejects.toThrow();
      await expect(
        Page.updateMany(
          { _id: ordinaryPageA._id },
          { $set: { status: 'published' } }
        )
      ).rejects.toThrow();
      await expect(
        Page.findOneAndUpdate(
          { _id: aboutPage._id },
          { $set: { status: 'published' } },
          { runValidators: true }
        )
      ).rejects.toThrow();
      await expect(
        Page.updateOne(
          { _id: aboutPage._id },
          [{ $set: { status: 'published' } }]
        )
      ).rejects.toThrow();

      // Supported publishing flow via save() enforces initiatives & bilingual completeness
      // while allowing valid edits on already-published pages without unpublishing.
      ordinaryPageA.title.gu = 'સામાન્ય એ';
      ordinaryPageA.introduction = { en: 'Valid intro A', gu: 'પરિચય એ' };
      ordinaryPageA.initiatives = [
        {
          key: 'init-1',
          title: { en: 'Initiative One', gu: '' },
          description: { en: 'Desc', gu: 'વર્ણન' },
        },
      ];
      ordinaryPageA.status = 'published';
      await expect(ordinaryPageA.save()).rejects.toThrow();

      ordinaryPageA.initiatives[0].title.gu = 'પ્રવૃત્તિ ૧';
      await ordinaryPageA.save();
      expect(ordinaryPageA.status).toBe('published');

      // Editing existing published page via save() succeeds cleanly.
      ordinaryPageA.subtitle = { en: 'Updated Sub', gu: 'અપડેટ પેટા' };
      await ordinaryPageA.save();
      expect(ordinaryPageA.status).toBe('published');
      expect(ordinaryPageA.subtitle.en).toBe('Updated Sub');

      // Clearing required published fields via query update without unpublishing is blocked.
      await expect(
        Page.updateOne(
          { _id: ordinaryPageA._id },
          { $set: { 'introduction.gu': '' } }
        )
      ).rejects.toThrow();

      // Ordinary non-system pages remain deletable and updatable cleanly.
      await Page.findByIdAndUpdate(ordinaryPageB._id, {
        $set: { subtitle: { en: 'Draft Sub', gu: 'ડ્રાફ્ટ' } },
      });
      await Page.deleteOne({ _id: ordinaryPageB._id });
      await Page.findByIdAndDelete(ordinaryPageC._id);
      await Page.deleteMany({ slug: { $in: ['ordinary-b', 'ordinary-c'] } });

      expect(await Page.findById(ordinaryPageB._id)).toBeNull();
      expect(await Page.findById(ordinaryPageC._id)).toBeNull();
      expect(await Page.findById(aboutPage._id)).not.toBeNull();
      expect((await Page.findById(aboutPage._id)).isDeleted).toBe(false);
    });

    it('protects Setting singleton key and deletion invariants while preserving legitimate updates and credential-free URLs', async () => {
      const { settings } = await seedDefaultSiteSettings();

      // Key change, unset, rename, and pipeline modifications blocked.
      await expect(
        Setting.updateOne({ key: 'site_settings' }, { $set: { key: 'other_settings' } })
      ).rejects.toThrow();
      await expect(
        Setting.findOneAndUpdate(
          { _id: settings._id },
          { $set: { key: 'other_settings' } }
        )
      ).rejects.toThrow();
      await expect(
        Setting.updateMany({ _id: settings._id }, { $unset: { key: '' } })
      ).rejects.toThrow();
      await expect(
        Setting.updateOne(
          { _id: settings._id },
          { $rename: { key: 'renamedKey' } }
        )
      ).rejects.toThrow();
      await expect(
        Setting.updateOne(
          { _id: settings._id },
          [{ $set: { key: 'pipeline_key' } }]
        )
      ).rejects.toThrow();
      await expect(
        Setting.updateOne({ _id: settings._id }, [{ $unset: 'key' }])
      ).rejects.toThrow();

      // Model-level singleton deletions blocked.
      await expect(settings.deleteOne()).rejects.toThrow();
      await expect(Setting.deleteOne({ key: 'site_settings' })).rejects.toThrow();
      await expect(Setting.deleteMany({})).rejects.toThrow();
      await expect(Setting.findOneAndDelete({ key: 'site_settings' })).rejects.toThrow();
      await expect(Setting.findByIdAndDelete(settings._id)).rejects.toThrow();

      // Credential-embedded URLs rejected; credential-free @ path URLs allowed.
      await expect(
        Setting.validate({
          officialLogo: { url: 'https://user:pass@example.com/logo.png' },
        })
      ).rejects.toThrow();
      await expect(
        Setting.validate({
          contact: { googleMapsUrl: 'https://admin:secret@maps.example.org' },
        })
      ).rejects.toThrow();
      await expect(
        Setting.validate({
          contact: {
            socialLinks: [{ label: 'Bad', url: 'https://@example.com/path' }],
          },
        })
      ).rejects.toThrow();

      // Ordinary updates succeed and preserve singleton key.
      const updated = await Setting.findOneAndUpdate(
        { key: 'site_settings' },
        {
          $set: {
            'contact.email': 'contact@mandal.test',
            'contact.socialLinks': [
              { label: 'Channel', url: 'https://example.org/@MandalChannel' },
            ],
          },
        },
        { new: true, runValidators: true }
      );
      expect(updated.key).toBe('site_settings');
      expect(updated.contact.email).toBe('contact@mandal.test');
      expect(updated.contact.socialLinks[0].url).toBe(
        'https://example.org/@MandalChannel'
      );
    });

    it('enforces lowercase 64-hex submissionHash validation, deterministic hashing, and lean exclusion on Enquiry', async () => {
      const baseFields = {
        fullName: 'Hash Validator',
        email: 'hash@mandal.test',
        subject: 'Validation Check',
        message: 'Checking submissionHash format and deterministic output.',
      };

      const validLowerHex = 'a'.repeat(64);
      const validEnquiry = await Enquiry.create({
        ...baseFields,
        submissionHash: validLowerHex,
      });
      expect(validEnquiry._id).toBeTruthy();

      // Rejects uppercase, non-hex, and invalid lengths.
      await expect(
        Enquiry.create({ ...baseFields, submissionHash: 'A'.repeat(64) })
      ).rejects.toThrow();
      await expect(
        Enquiry.create({ ...baseFields, submissionHash: 'g'.repeat(64) })
      ).rejects.toThrow();
      await expect(
        Enquiry.create({ ...baseFields, submissionHash: 'a'.repeat(63) })
      ).rejects.toThrow();

      // Invalid phone rejected.
      await expect(
        Enquiry.create({ ...baseFields, phone: '123' })
      ).rejects.toThrow();

      // Deterministic auto-hash generation across case/whitespace & lean exclusion.
      const h1 = computeEnquirySubmissionHash({
        email: '  User@Mandal.Test ',
        subject: '  Test Subject  ',
        message: '  Same enquiry body here. ',
      });
      const h2 = computeEnquirySubmissionHash({
        email: 'user@mandal.test',
        subject: 'Test Subject',
        message: 'Same enquiry body here.',
      });
      expect(h1).toBe(h2);
      expect(h1).toMatch(/^[a-f0-9]{64}$/);

      const autoDoc = await Enquiry.create({
        fullName: 'Auto Hash User',
        email: 'User@Mandal.Test',
        subject: 'Test Subject',
        message: 'Same enquiry body here.',
        ipAddress: '198.51.100.7',
      });
      const leanResult = await Enquiry.findById(autoDoc._id).lean();
      expect(leanResult.submissionHash).toBeUndefined();
      expect(leanResult.ipAddress).toBeUndefined();
    });
  });
});
