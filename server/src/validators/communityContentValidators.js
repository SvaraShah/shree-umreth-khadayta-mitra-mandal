import { z } from 'zod';
import { PAGE_STATUSES, SLUG_REGEX } from '../models/Page.js';
import { isValidHttpUrl } from '../models/Setting.js';
import { OBJECT_ID_REGEX } from '../utils/dateValidators.js';

export const contentIdParamSchema = z
  .object({
    id: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid identifier.'),
  })
  .strict();

export const slugParamSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(80)
      .regex(SLUG_REGEX, 'Invalid slug format.'),
  })
  .strict();

function bilingualRequired(maxEn, maxGu, label) {
  return z
    .object({
      en: z.string().trim().min(1, `${label} (English) is required.`).max(maxEn),
      gu: z.string().trim().max(maxGu).default(''),
    })
    .strict();
}

function bilingualOptional(maxEn, maxGu) {
  return z
    .object({
      en: z.string().trim().max(maxEn).default(''),
      gu: z.string().trim().max(maxGu).default(''),
    })
    .strict();
}

function bilingualPatch(maxEn, maxGu, { minEn = 0 } = {}) {
  return z
    .object({
      en: z.string().trim().min(minEn).max(maxEn).optional(),
      gu: z.string().trim().max(maxGu).optional(),
    })
    .strict()
    .refine((obj) => obj.en !== undefined || obj.gu !== undefined, {
      message: 'At least one language field must be provided.',
    });
}

const imageSlotInputSchema = z
  .object({
    url: z
      .union([
        z.string().trim().min(1).max(1000).refine(isValidHttpUrl, {
          message: 'Image URL must use http or https protocol.',
        }),
        z.null(),
      ])
      .optional(),
    publicId: z.union([z.string().trim().min(1).max(300), z.null()]).optional(),
    alt: bilingualPatch(200, 300).optional(),
  })
  .strict();

// Gallery Albums & Images
export const createAlbumSchema = z
  .object({
    title: bilingualRequired(160, 240, 'Album title'),
    description: bilingualOptional(1500, 2250).optional(),
    eventId: z.string().trim().regex(OBJECT_ID_REGEX).nullable().optional(),
    coverImage: imageSlotInputSchema.optional(),
    displayOrder: z.number().int().min(0).default(0),
    status: z.enum(PAGE_STATUSES).default('draft'),
  })
  .strict();

export const updateAlbumSchema = z
  .object({
    expectedVersion: z.number().int().min(0).optional(),
    title: bilingualPatch(160, 240, { minEn: 1 }).optional(),
    description: bilingualPatch(1500, 2250).optional(),
    eventId: z.string().trim().regex(OBJECT_ID_REGEX).nullable().optional(),
    coverImage: imageSlotInputSchema.optional(),
    displayOrder: z.number().int().min(0).optional(),
    status: z.enum(PAGE_STATUSES).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).some((k) => k !== 'expectedVersion'), {
    message: 'At least one album field is required for update.',
  });

export const addAlbumImagesSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            url: z.string().trim().min(1).max(1000).refine(isValidHttpUrl),
            publicId: z.string().trim().min(1).max(300),
            mediaAssetId: z.string().trim().regex(OBJECT_ID_REGEX).nullable().optional(),
            caption: bilingualOptional(300, 450).optional(),
            displayOrder: z.number().int().min(0).optional(),
          })
          .strict()
      )
      .min(1)
      .max(20),
  })
  .strict();

export const updateGalleryImageSchema = z
  .object({
    caption: bilingualPatch(300, 450).optional(),
    displayOrder: z.number().int().min(0).optional(),
  })
  .strict()
  .refine((d) => d.caption !== undefined || d.displayOrder !== undefined, {
    message: 'Caption or displayOrder must be provided.',
  });

// Events
export const createEventSchema = z
  .object({
    slug: z.string().trim().toLowerCase().min(2).max(80).regex(SLUG_REGEX),
    title: bilingualRequired(160, 240, 'Event title'),
    summary: bilingualOptional(400, 600).optional(),
    description: bilingualOptional(5000, 7500).optional(),
    eventDate: z.coerce.date(),
    timeText: bilingualOptional(80, 120).optional(),
    venue: bilingualOptional(240, 360).optional(),
    coverImage: imageSlotInputSchema.optional(),
    albumId: z.string().trim().regex(OBJECT_ID_REGEX).nullable().optional(),
    status: z.enum(PAGE_STATUSES).default('draft'),
  })
  .strict();

export const updateEventSchema = z
  .object({
    expectedVersion: z.number().int().min(0).optional(),
    slug: z.string().trim().toLowerCase().min(2).max(80).regex(SLUG_REGEX).optional(),
    title: bilingualPatch(160, 240, { minEn: 1 }).optional(),
    summary: bilingualPatch(400, 600).optional(),
    description: bilingualPatch(5000, 7500).optional(),
    eventDate: z.coerce.date().optional(),
    timeText: bilingualPatch(80, 120).optional(),
    venue: bilingualPatch(240, 360).optional(),
    coverImage: imageSlotInputSchema.optional(),
    albumId: z.string().trim().regex(OBJECT_ID_REGEX).nullable().optional(),
    status: z.enum(PAGE_STATUSES).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).some((k) => k !== 'expectedVersion'), {
    message: 'At least one event field is required for update.',
  });

// Announcements
export const createAnnouncementSchema = z
  .object({
    slug: z.string().trim().toLowerCase().min(2).max(80).regex(SLUG_REGEX),
    title: bilingualRequired(160, 240, 'Announcement title'),
    summary: bilingualOptional(500, 750).optional(),
    description: bilingualOptional(5000, 7500).optional(),
    featuredImage: imageSlotInputSchema.optional(),
    priority: z.number().int().min(0).default(0),
    status: z.enum(PAGE_STATUSES).default('draft'),
  })
  .strict();

export const updateAnnouncementSchema = z
  .object({
    expectedVersion: z.number().int().min(0).optional(),
    slug: z.string().trim().toLowerCase().min(2).max(80).regex(SLUG_REGEX).optional(),
    title: bilingualPatch(160, 240, { minEn: 1 }).optional(),
    summary: bilingualPatch(500, 750).optional(),
    description: bilingualPatch(5000, 7500).optional(),
    featuredImage: imageSlotInputSchema.optional(),
    priority: z.number().int().min(0).optional(),
    status: z.enum(PAGE_STATUSES).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).some((k) => k !== 'expectedVersion'), {
    message: 'At least one announcement field is required for update.',
  });
