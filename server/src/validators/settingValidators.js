import { z } from 'zod';
import { HOMEPAGE_SECTION_KEYS, isValidHttpUrl } from '../models/Setting.js';

function hasControlCharacters(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    ) {
      return true;
    }
  }
  return false;
}

function safeTrimmedString({ min = 0, max, label }) {
  return z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must not exceed ${max} characters.`)
    .refine((val) => !hasControlCharacters(val), {
      message: `${label} contains unsupported control characters.`,
    });
}

function nullableSafeTrimmedString({ max, label }) {
  return z.union([safeTrimmedString({ min: 1, max, label }), z.null()]);
}

const httpUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL must not be empty.')
  .max(1000, 'URL must not exceed 1000 characters.')
  .refine(isValidHttpUrl, {
    message:
      'URL must use http or https protocol without embedded credentials.',
  });

function bilingualStringPatchSchema(maxEn, maxGu, label, { min = 0 } = {}) {
  return z
    .object({
      en: safeTrimmedString({ min, max: maxEn, label: `${label} (English)` }).optional(),
      gu: safeTrimmedString({ min, max: maxGu, label: `${label} (Gujarati)` }).optional(),
    })
    .strict()
    .refine((obj) => obj.en !== undefined || obj.gu !== undefined, {
      message: `At least one language field must be provided for ${label}.`,
    });
}

function nullableBilingualPatchSchema(maxEn, maxGu, label) {
  return z
    .object({
      en: nullableSafeTrimmedString({
        max: maxEn,
        label: `${label} (English)`,
      }).optional(),
      gu: nullableSafeTrimmedString({
        max: maxGu,
        label: `${label} (Gujarati)`,
      }).optional(),
    })
    .strict()
    .refine((obj) => obj.en !== undefined || obj.gu !== undefined, {
      message: `At least one language field must be provided for ${label}.`,
    });
}

function mediaSlotPatchSchema(label) {
  return z
    .object({
      url: z.union([httpUrlSchema, z.null()]).optional(),
      publicId: z
        .union([
          safeTrimmedString({ min: 1, max: 300, label: `${label} publicId` }),
          z.null(),
        ])
        .optional(),
      alt: bilingualStringPatchSchema(200, 300, `${label} alt`).optional(),
    })
    .strict()
    .refine(
      (obj) =>
        obj.url !== undefined ||
        obj.publicId !== undefined ||
        obj.alt !== undefined,
      {
        message: `At least one property must be provided for ${label}.`,
      }
    );
}

const socialLinkSchema = z
  .object({
    label: safeTrimmedString({ min: 1, max: 60, label: 'Social link label' }),
    url: httpUrlSchema,
  })
  .strict();

const socialLinkUpsertSchema = z
  .object({
    targetLabel: safeTrimmedString({
      min: 1,
      max: 60,
      label: 'Target social link label',
    }).optional(),
    label: safeTrimmedString({ min: 1, max: 60, label: 'Social link label' }),
    url: httpUrlSchema,
  })
  .strict();

const socialLinksArraySchema = z
  .array(socialLinkSchema)
  .max(10, 'Cannot store more than 10 social links.')
  .refine(
    (links) => {
      const seen = new Set();
      for (const link of links) {
        const key = link.label.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    },
    { message: 'Social link labels must be unique.' }
  );

const socialLinksPatchSchema = z
  .object({
    upsert: z
      .array(socialLinkUpsertSchema)
      .min(1, 'At least one social link update is required.')
      .max(10, 'Cannot upsert more than 10 social links at once.')
      .optional(),
    removeLabels: z
      .array(
        safeTrimmedString({
          min: 1,
          max: 60,
          label: 'Social link removal label',
        })
      )
      .min(1, 'At least one removal label is required.')
      .max(10, 'Cannot remove more than 10 social links at once.')
      .optional(),
  })
  .strict()
  .refine(
    (obj) => obj.upsert !== undefined || obj.removeLabels !== undefined,
    {
      message: 'socialLinksPatch must include upsert or removeLabels.',
    }
  );

const bannerImagesPatchSchema = z
  .object({
    heritage: mediaSlotPatchSchema('bannerImages.heritage').optional(),
    diyas: mediaSlotPatchSchema('bannerImages.diyas').optional(),
  })
  .strict()
  .refine((obj) => obj.heritage !== undefined || obj.diyas !== undefined, {
    message: 'bannerImages must include heritage or diyas.',
  });

const contactPatchSchema = z
  .object({
    address: nullableBilingualPatchSchema(500, 800, 'contact.address').optional(),
    phone: nullableBilingualPatchSchema(60, 80, 'contact.phone').optional(),
    email: z
      .union([
        z
          .string()
          .trim()
          .toLowerCase()
          .email('Please provide a valid contact email address.')
          .max(254, 'Email must not exceed 254 characters.'),
        z.null(),
      ])
      .optional(),
    officeHours: nullableBilingualPatchSchema(
      200,
      300,
      'contact.officeHours'
    ).optional(),
    googleMapsUrl: z.union([httpUrlSchema, z.null()]).optional(),
    socialLinks: socialLinksArraySchema.optional(),
    socialLinksPatch: socialLinksPatchSchema.optional(),
  })
  .strict()
  .refine(
    (obj) => !(obj.socialLinks !== undefined && obj.socialLinksPatch !== undefined),
    {
      message: 'Provide either socialLinks or socialLinksPatch, not both.',
      path: ['socialLinksPatch'],
    }
  )
  .refine(
    (obj) =>
      obj.address !== undefined ||
      obj.phone !== undefined ||
      obj.email !== undefined ||
      obj.officeHours !== undefined ||
      obj.googleMapsUrl !== undefined ||
      obj.socialLinks !== undefined ||
      obj.socialLinksPatch !== undefined,
    {
      message: 'At least one contact property must be provided.',
    }
  );

const homepageVisibilityPatchSchema = z
  .object({
    leadership: z.boolean().optional(),
    events: z.boolean().optional(),
    announcements: z.boolean().optional(),
    gallery: z.boolean().optional(),
    contactSummary: z.boolean().optional(),
  })
  .strict()
  .refine(
    (obj) =>
      obj.leadership !== undefined ||
      obj.events !== undefined ||
      obj.announcements !== undefined ||
      obj.gallery !== undefined ||
      obj.contactSummary !== undefined,
    { message: 'At least one section visibility flag must be provided.' }
  );

const homepagePatchSchema = z
  .object({
    heroEyebrow: bilingualStringPatchSchema(80, 120, 'homepage.heroEyebrow').optional(),
    heroTitle: bilingualStringPatchSchema(160, 240, 'homepage.heroTitle').optional(),
    heroSubtitle: bilingualStringPatchSchema(300, 450, 'homepage.heroSubtitle').optional(),
    heroPrimaryCtaLabel: bilingualStringPatchSchema(60, 90, 'homepage.heroPrimaryCtaLabel').optional(),
    heroSecondaryCtaLabel: bilingualStringPatchSchema(60, 90, 'homepage.heroSecondaryCtaLabel').optional(),
    introEyebrow: bilingualStringPatchSchema(80, 120, 'homepage.introEyebrow').optional(),
    introTitle: bilingualStringPatchSchema(160, 240, 'homepage.introTitle').optional(),
    introDescription: bilingualStringPatchSchema(1500, 2250, 'homepage.introDescription').optional(),
    valuesEyebrow: bilingualStringPatchSchema(80, 120, 'homepage.valuesEyebrow').optional(),
    valuesTitle: bilingualStringPatchSchema(160, 240, 'homepage.valuesTitle').optional(),
    valuesDescription: bilingualStringPatchSchema(300, 450, 'homepage.valuesDescription').optional(),
    sectionsVisibility: homepageVisibilityPatchSchema.optional(),
    sectionOrder: z
      .array(z.enum(HOMEPAGE_SECTION_KEYS))
      .min(1)
      .max(HOMEPAGE_SECTION_KEYS.length)
      .refine((arr) => new Set(arr).size === arr.length, {
        message: 'sectionOrder must not contain duplicate section keys.',
      })
      .optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one homepage property must be provided.',
  });

const seoPatchSchema = z
  .object({
    defaultMetaTitle: bilingualStringPatchSchema(160, 240, 'seo.defaultMetaTitle').optional(),
    defaultMetaDescription: bilingualStringPatchSchema(320, 480, 'seo.defaultMetaDescription').optional(),
    keywords: bilingualStringPatchSchema(300, 450, 'seo.keywords').optional(),
    ogImage: mediaSlotPatchSchema('seo.ogImage').optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one SEO property must be provided.',
  });

export const updateSettingsSchema = z
  .object({
    expectedVersion: z
      .number()
      .int('expectedVersion must be an integer.')
      .min(0, 'expectedVersion must be non-negative.')
      .optional(),
    mandalName: bilingualStringPatchSchema(160, 240, 'mandalName', { min: 1 }).optional(),
    tagline: bilingualStringPatchSchema(240, 360, 'tagline', { min: 1 }).optional(),
    establishmentYear: nullableBilingualPatchSchema(
      80,
      120,
      'establishmentYear'
    ).optional(),
    officialLogo: mediaSlotPatchSchema('officialLogo').optional(),
    heroBanner: mediaSlotPatchSchema('heroBanner').optional(),
    aboutImage: mediaSlotPatchSchema('aboutImage').optional(),
    bannerImages: bannerImagesPatchSchema.optional(),
    contact: contactPatchSchema.optional(),
    homepage: homepagePatchSchema.optional(),
    seo: seoPatchSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.mandalName !== undefined ||
      data.tagline !== undefined ||
      data.establishmentYear !== undefined ||
      data.officialLogo !== undefined ||
      data.heroBanner !== undefined ||
      data.aboutImage !== undefined ||
      data.bannerImages !== undefined ||
      data.contact !== undefined ||
      data.homepage !== undefined ||
      data.seo !== undefined,
    {
      message: 'At least one settings field is required for update.',
    }
  );
