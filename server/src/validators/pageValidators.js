import { z } from 'zod';
import { PAGE_STATUSES, SLUG_REGEX } from '../models/Page.js';
import { isValidHttpUrl } from '../models/Setting.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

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

function bilingualPatchSchema(maxEn, maxGu, label, { minEn = 0, minGu = 0 } = {}) {
  return z
    .object({
      en: safeTrimmedString({
        min: minEn,
        max: maxEn,
        label: `${label} (English)`,
      }).optional(),
      gu: safeTrimmedString({
        min: minGu,
        max: maxGu,
        label: `${label} (Gujarati)`,
      }).optional(),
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

const slugSchema = z
  .string({ required_error: 'Slug is required.' })
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters.')
  .max(80, 'Slug must not exceed 80 characters.')
  .regex(
    SLUG_REGEX,
    'Slug must contain lowercase alphanumeric words separated by hyphens.'
  );

const initiativeInputSchema = z
  .object({
    key: safeTrimmedString({ min: 1, max: 60, label: 'Initiative key' }),
    title: z
      .object({
        en: safeTrimmedString({
          min: 0,
          max: 160,
          label: 'Initiative title (English)',
        }).default(''),
        gu: safeTrimmedString({
          min: 0,
          max: 240,
          label: 'Initiative title (Gujarati)',
        }).default(''),
      })
      .strict(),
    description: z
      .object({
        en: safeTrimmedString({
          min: 0,
          max: 1200,
          label: 'Initiative description (English)',
        }).default(''),
        gu: safeTrimmedString({
          min: 0,
          max: 1800,
          label: 'Initiative description (Gujarati)',
        }).default(''),
      })
      .strict(),
    displayOrder: z
      .number()
      .int('displayOrder must be an integer.')
      .min(0, 'displayOrder must be non-negative.')
      .max(1000, 'displayOrder is out of range.')
      .optional(),
  })
  .strict();

const initiativesArraySchema = z
  .array(initiativeInputSchema)
  .max(12, 'Cannot store more than 12 initiatives on a page.')
  .refine(
    (items) => {
      const seen = new Set();
      for (const item of items) {
        const key = item.key.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    },
    { message: 'Initiative keys must be unique within a page.' }
  );

export const pageIdParamsSchema = z
  .object({
    id: z
      .string({ required_error: 'Page ID is required.' })
      .trim()
      .regex(OBJECT_ID_REGEX, 'Invalid page identifier.'),
  })
  .strict();

export const pageSlugParamsSchema = z
  .object({
    slug: slugSchema,
  })
  .strict();

export const listPagesQuerySchema = z
  .object({
    page: z.coerce
      .number()
      .int('Page must be an integer.')
      .min(1, 'Page must be at least 1.')
      .max(10000, 'Page is out of range.')
      .default(1),
    limit: z.coerce
      .number()
      .int('Limit must be an integer.')
      .min(1, 'Limit must be at least 1.')
      .max(100, 'Limit must not exceed 100.')
      .default(20),
    status: z.enum(PAGE_STATUSES).optional(),
    slug: slugSchema.optional(),
    search: z.string().trim().max(120).optional(),
    isDeleted: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
    sortBy: z
      .enum(['updatedAt', 'createdAt', 'publishedAt', 'title', 'slug'])
      .default('updatedAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

const pageSeoOgImageSchema = z
  .object({
    url: z
      .union([
        z
          .string()
          .trim()
          .min(1)
          .max(1000)
          .refine(isValidHttpUrl, {
            message: 'OG image URL must use http or https protocol.',
          }),
        z.null(),
      ])
      .optional(),
    publicId: z
      .union([
        safeTrimmedString({ min: 1, max: 300, label: 'seo.ogImage.publicId' }),
        z.null(),
      ])
      .optional(),
    alt: bilingualPatchSchema(200, 300, 'seo.ogImage.alt').optional(),
  })
  .strict()
  .refine(
    (obj) =>
      obj.url !== undefined ||
      obj.publicId !== undefined ||
      obj.alt !== undefined,
    { message: 'At least one seo.ogImage property must be provided.' }
  );

const pageSeoPatchSchema = z
  .object({
    metaTitle: bilingualPatchSchema(160, 240, 'seo.metaTitle').optional(),
    metaDescription: bilingualPatchSchema(320, 480, 'seo.metaDescription').optional(),
    ogImage: pageSeoOgImageSchema.optional(),
  })
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one seo property must be provided.',
  });

export const createPageSchema = z
  .object({
    slug: slugSchema,
    status: z
      .literal('draft', {
        error: 'New pages must start with status "draft".',
      })
      .optional(),
    title: z
      .object({
        en: safeTrimmedString({
          min: 1,
          max: 160,
          label: 'title (English)',
        }),
        gu: safeTrimmedString({
          min: 0,
          max: 240,
          label: 'title (Gujarati)',
        }).optional(),
      })
      .strict(),
    subtitle: bilingualPatchSchema(300, 450, 'subtitle').optional(),
    introduction: bilingualPatchSchema(2000, 3000, 'introduction').optional(),
    history: bilingualPatchSchema(5000, 7500, 'history').optional(),
    establishmentYear: nullableBilingualPatchSchema(
      80,
      120,
      'establishmentYear'
    ).optional(),
    vision: bilingualPatchSchema(2000, 3000, 'vision').optional(),
    mission: bilingualPatchSchema(2000, 3000, 'mission').optional(),
    values: bilingualPatchSchema(1000, 1500, 'values').optional(),
    initiatives: initiativesArraySchema.optional(),
    seo: pageSeoPatchSchema.optional(),
  })
  .strict();

export const updatePageSchema = z
  .object({
    expectedVersion: z
      .number()
      .int('expectedVersion must be an integer.')
      .min(0, 'expectedVersion must be non-negative.')
      .optional(),
    slug: slugSchema.optional(),
    status: z.enum(PAGE_STATUSES).optional(),
    title: bilingualPatchSchema(160, 240, 'title', { minEn: 1, minGu: 0 }).optional(),
    subtitle: bilingualPatchSchema(300, 450, 'subtitle').optional(),
    introduction: bilingualPatchSchema(2000, 3000, 'introduction').optional(),
    history: bilingualPatchSchema(5000, 7500, 'history').optional(),
    establishmentYear: nullableBilingualPatchSchema(
      80,
      120,
      'establishmentYear'
    ).optional(),
    vision: bilingualPatchSchema(2000, 3000, 'vision').optional(),
    mission: bilingualPatchSchema(2000, 3000, 'mission').optional(),
    values: bilingualPatchSchema(1000, 1500, 'values').optional(),
    initiatives: initiativesArraySchema.optional(),
    seo: pageSeoPatchSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.slug !== undefined ||
      data.status !== undefined ||
      data.title !== undefined ||
      data.subtitle !== undefined ||
      data.introduction !== undefined ||
      data.history !== undefined ||
      data.establishmentYear !== undefined ||
      data.vision !== undefined ||
      data.mission !== undefined ||
      data.values !== undefined ||
      data.initiatives !== undefined ||
      data.seo !== undefined,
    {
      message: 'At least one page field is required for update.',
    }
  );
