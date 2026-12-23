import { z } from 'zod';
import { SYSTEM_ROLES } from '../constants/rbac.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ROLE_VALUES = Object.values(SYSTEM_ROLES);

function parseDateQueryValue(rawValue, { endOfDay = false } = {}) {
  const trimmed = String(rawValue).trim();
  const dateOnlyMatch = trimmed.match(DATE_ONLY_REGEX);

  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const date = new Date(
      Date.UTC(
        year,
        month - 1,
        day,
        endOfDay ? 23 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 999 : 0
      )
    );

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }

    return date;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function createDateQuerySchema({ endOfDay = false } = {}) {
  return z
    .string()
    .trim()
    .refine((val) => parseDateQueryValue(val, { endOfDay }) !== null, {
      message: 'Invalid date format.',
    })
    .transform((val) => parseDateQueryValue(val, { endOfDay }));
}

export const listAdminsQuerySchema = z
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
    role: z.enum(ROLE_VALUES).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
    onboardingStatus: z.enum(['pending', 'completed']).optional(),
    search: z.string().trim().max(120).optional(),
  })
  .strict();

export const createAdminSchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required.' })
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must not exceed 120 characters.'),
    email: z
      .string({ required_error: 'Email is required.' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address.')
      .max(254, 'Email must not exceed 254 characters.'),
    role: z.enum(ROLE_VALUES, {
      error: 'A valid system role is required.',
    }),
  })
  .strict();

export const updateAdminSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must not exceed 120 characters.')
      .optional(),
    role: z.enum(ROLE_VALUES).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.role !== undefined ||
      data.isActive !== undefined,
    {
      message: 'At least one updatable field is required.',
    }
  );

export const listActivityLogsQuerySchema = z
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
    action: z.string().trim().max(100).optional(),
    actor: z
      .string()
      .trim()
      .regex(OBJECT_ID_REGEX, 'Invalid actor identifier.')
      .optional(),
    resourceType: z.string().trim().max(64).optional(),
    fromDate: createDateQuerySchema({ endOfDay: false }).optional(),
    toDate: createDateQuerySchema({ endOfDay: true }).optional(),
    search: z.string().trim().max(120).optional(),
  })
  .strict()
  .refine(
    (data) => {
      if (data.fromDate && data.toDate) {
        return data.fromDate <= data.toDate;
      }
      return true;
    },
    {
      message: 'fromDate must be earlier than or equal to toDate.',
      path: ['fromDate'],
    }
  );
