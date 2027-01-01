import { z } from 'zod';
import { MEDIA_CATEGORIES } from '../models/MediaAsset.js';
import { OBJECT_ID_REGEX } from '../utils/dateValidators.js';

export const mediaIdParamSchema = z
  .object({
    id: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid media asset identifier.'),
  })
  .strict();

export const listMediaQuerySchema = z
  .object({
    page: z.coerce
      .number()
      .int('Page must be an integer.')
      .min(1)
      .max(10000)
      .default(1),
    limit: z.coerce
      .number()
      .int('Limit must be an integer.')
      .min(1)
      .max(100)
      .default(24),
    category: z.enum(MEDIA_CATEGORIES).optional(),
    search: z.string().trim().max(120).optional(),
    isArchived: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
  })
  .strict();

export const uploadMediaBodySchema = z
  .object({
    category: z.enum(MEDIA_CATEGORIES).default('general'),
    altEn: z.string().trim().max(200).optional().default(''),
    altGu: z.string().trim().max(300).optional().default(''),
    captionEn: z.string().trim().max(300).optional().default(''),
    captionGu: z.string().trim().max(450).optional().default(''),
  })
  .strict();

export const updateMediaMetadataSchema = z
  .object({
    category: z.enum(MEDIA_CATEGORIES).optional(),
    alt: z
      .object({
        en: z.string().trim().max(200).optional(),
        gu: z.string().trim().max(300).optional(),
      })
      .strict()
      .optional(),
    caption: z
      .object({
        en: z.string().trim().max(300).optional(),
        gu: z.string().trim().max(450).optional(),
      })
      .strict()
      .optional(),
    isArchived: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.category !== undefined ||
      data.alt !== undefined ||
      data.caption !== undefined ||
      data.isArchived !== undefined,
    {
      message: 'At least one media property must be provided for update.',
    }
  );
