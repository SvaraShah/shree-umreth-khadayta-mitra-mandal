import { z } from 'zod';
import { SYSTEM_ROLES } from '../constants/rbac.js';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const ROLE_VALUES = Object.values(SYSTEM_ROLES);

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

const dateQuerySchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid date format.',
  })
  .transform((val) => new Date(val));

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
    fromDate: dateQuerySchema.optional(),
    toDate: dateQuerySchema.optional(),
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
