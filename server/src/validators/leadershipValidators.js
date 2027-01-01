import { z } from 'zod';
import { PAGE_STATUSES } from '../models/Page.js';
import { isValidHttpUrl } from '../models/Setting.js';
import { OBJECT_ID_REGEX } from '../utils/dateValidators.js';

export const idParamSchema = z
  .object({
    id: z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid identifier.'),
  })
  .strict();

function bilingualSchema(maxEn, maxGu, label, { requiredEn = false } = {}) {
  const enSchema = requiredEn
    ? z.string().trim().min(1, `${label} (English) is required.`).max(maxEn)
    : z.string().trim().max(maxEn).default('');

  return z
    .object({
      en: enSchema,
      gu: z.string().trim().max(maxGu).default(''),
    })
    .strict();
}

function bilingualPatchSchema(maxEn, maxGu, label, { minEn = 0 } = {}) {
  return z
    .object({
      en: z.string().trim().min(minEn).max(maxEn).optional(),
      gu: z.string().trim().max(maxGu).optional(),
    })
    .strict()
    .refine((obj) => obj.en !== undefined || obj.gu !== undefined, {
      message: `At least one language field must be provided for ${label}.`,
    });
}

const photoInputSchema = z
  .object({
    url: z
      .union([
        z.string().trim().min(1).max(1000).refine(isValidHttpUrl, {
          message: 'Photo URL must use http or https protocol.',
        }),
        z.null(),
      ])
      .optional(),
    publicId: z.union([z.string().trim().min(1).max(300), z.null()]).optional(),
    alt: bilingualPatchSchema(200, 300, 'photo.alt').optional(),
  })
  .strict();

export const createPersonSchema = z
  .object({
    fullName: bilingualSchema(160, 240, 'fullName', { requiredEn: true }),
    biography: bilingualSchema(3000, 4500, 'biography').optional(),
    photo: photoInputSchema.optional(),
  })
  .strict();

export const updatePersonSchema = z
  .object({
    expectedVersion: z.number().int().min(0).optional(),
    fullName: bilingualPatchSchema(160, 240, 'fullName', { minEn: 1 }).optional(),
    biography: bilingualPatchSchema(3000, 4500, 'biography').optional(),
    photo: photoInputSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.biography !== undefined ||
      data.photo !== undefined,
    { message: 'At least one field must be provided to update a person profile.' }
  );

export const createPresidentTenureSchema = z
  .object({
    personId: z.string().trim().regex(OBJECT_ID_REGEX, 'Valid personId is required.'),
    fromYear: z.number().int().min(1800).max(2100),
    toYear: z.number().int().min(1800).max(2100).nullable().optional().default(null),
    achievements: bilingualSchema(3000, 4500, 'achievements').optional(),
    displayOrder: z.number().int().min(0).default(0),
    status: z.enum(PAGE_STATUSES).default('draft'),
  })
  .strict()
  .refine((d) => d.toYear === null || d.toYear >= d.fromYear, {
    message: 'toYear must be null or greater than or equal to fromYear.',
    path: ['toYear'],
  });

export const updatePresidentTenureSchema = z
  .object({
    expectedVersion: z.number().int().min(0).optional(),
    personId: z.string().trim().regex(OBJECT_ID_REGEX).optional(),
    fromYear: z.number().int().min(1800).max(2100).optional(),
    toYear: z.number().int().min(1800).max(2100).nullable().optional(),
    achievements: bilingualPatchSchema(3000, 4500, 'achievements').optional(),
    displayOrder: z.number().int().min(0).optional(),
    status: z.enum(PAGE_STATUSES).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).some((k) => k !== 'expectedVersion'), {
    message: 'At least one tenure field is required for update.',
  });

export const createCommitteeTermSchema = z
  .object({
    title: bilingualSchema(160, 240, 'title', { requiredEn: true }),
    fromYear: z.number().int().min(1800).max(2100),
    toYear: z.number().int().min(1800).max(2100).nullable().optional().default(null),
    isCurrent: z.boolean().default(false),
    groupPhoto: photoInputSchema.optional(),
    displayOrder: z.number().int().min(0).default(0),
    status: z.enum(PAGE_STATUSES).default('draft'),
  })
  .strict()
  .refine((d) => d.toYear === null || d.toYear >= d.fromYear, {
    message: 'toYear must be null or greater than or equal to fromYear.',
    path: ['toYear'],
  });

export const updateCommitteeTermSchema = z
  .object({
    expectedVersion: z.number().int().min(0).optional(),
    title: bilingualPatchSchema(160, 240, 'title', { minEn: 1 }).optional(),
    fromYear: z.number().int().min(1800).max(2100).optional(),
    toYear: z.number().int().min(1800).max(2100).nullable().optional(),
    isCurrent: z.boolean().optional(),
    groupPhoto: photoInputSchema.optional(),
    displayOrder: z.number().int().min(0).optional(),
    status: z.enum(PAGE_STATUSES).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).some((k) => k !== 'expectedVersion'), {
    message: 'At least one committee term field is required for update.',
  });

export const createCommitteeMembershipSchema = z
  .object({
    personId: z.string().trim().regex(OBJECT_ID_REGEX, 'Valid personId is required.'),
    committeeTermId: z
      .string()
      .trim()
      .regex(OBJECT_ID_REGEX, 'Valid committeeTermId is required.'),
    designation: bilingualSchema(120, 180, 'designation', { requiredEn: true }),
    displayOrder: z.number().int().min(0).default(0),
    status: z.enum(PAGE_STATUSES).default('draft'),
  })
  .strict();

export const updateCommitteeMembershipSchema = z
  .object({
    expectedVersion: z.number().int().min(0).optional(),
    personId: z.string().trim().regex(OBJECT_ID_REGEX).optional(),
    committeeTermId: z.string().trim().regex(OBJECT_ID_REGEX).optional(),
    designation: bilingualPatchSchema(120, 180, 'designation', { minEn: 1 }).optional(),
    displayOrder: z.number().int().min(0).optional(),
    status: z.enum(PAGE_STATUSES).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).some((k) => k !== 'expectedVersion'), {
    message: 'At least one committee membership field is required for update.',
  });
