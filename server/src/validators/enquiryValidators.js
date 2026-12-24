import { z } from 'zod';
import { ENQUIRY_STATUSES } from '../models/Enquiry.js';
import {
  createDateQuerySchema,
  OBJECT_ID_REGEX,
} from '../utils/dateValidators.js';

const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

function hasSingleLineControlChars(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

function hasDisallowedBodyControlChars(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const isAllowedWhitespace = code === 9 || code === 10 || code === 13;
    if (!isAllowedWhitespace && (code <= 31 || code === 127)) {
      return true;
    }
  }
  return false;
}

export const enquiryIdParamsSchema = z
  .object({
    id: z
      .string({ required_error: 'Enquiry ID is required.' })
      .trim()
      .regex(OBJECT_ID_REGEX, 'Invalid enquiry identifier.'),
  })
  .strict();

export const submitEnquirySchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required.' })
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must not exceed 120 characters.')
      .refine((val) => !hasSingleLineControlChars(val), {
        message: 'Full name contains unsupported control characters.',
      }),
    email: z
      .string({ required_error: 'Email is required.' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address.')
      .max(254, 'Email must not exceed 254 characters.'),
    phone: z
      .string()
      .trim()
      .max(20, 'Phone number must not exceed 20 characters.')
      .refine((val) => !hasSingleLineControlChars(val), {
        message: 'Phone number contains unsupported control characters.',
      })
      .refine(
        (val) => {
          if (!val) return true;
          const digitsCount = val.replace(/\D/g, '').length;
          return (
            PHONE_REGEX.test(val) && digitsCount >= 7 && digitsCount <= 15
          );
        },
        { message: 'Please provide a valid phone number.' }
      )
      .optional()
      .default(''),
    subject: z
      .string({ required_error: 'Subject is required.' })
      .trim()
      .min(2, 'Subject must be at least 2 characters.')
      .max(200, 'Subject must not exceed 200 characters.')
      .refine((val) => !hasSingleLineControlChars(val), {
        message: 'Subject contains unsupported control characters.',
      }),
    message: z
      .string({ required_error: 'Message is required.' })
      .trim()
      .min(10, 'Message must be at least 10 characters.')
      .max(3000, 'Message must not exceed 3000 characters.')
      .refine((val) => !hasDisallowedBodyControlChars(val), {
        message: 'Message contains unsupported control characters.',
      }),
  })
  .strict();

export const listEnquiriesQuerySchema = z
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
    status: z.enum(ENQUIRY_STATUSES).optional(),
    handledBy: z
      .string()
      .trim()
      .refine(
        (val) => val === 'unassigned' || OBJECT_ID_REGEX.test(val),
        'handledBy filter must be "unassigned" or a valid administrator ID.'
      )
      .optional(),
    search: z.string().trim().max(120).optional(),
    fromDate: createDateQuerySchema({ endOfDay: false }).optional(),
    toDate: createDateQuerySchema({ endOfDay: true }).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'status']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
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

export const updateEnquirySchema = z
  .object({
    status: z.enum(ENQUIRY_STATUSES).optional(),
    adminNotes: z
      .string()
      .trim()
      .max(2000, 'Admin notes must not exceed 2000 characters.')
      .refine((val) => !hasDisallowedBodyControlChars(val), {
        message: 'Admin notes contain unsupported control characters.',
      })
      .optional(),
    handledBy: z
      .union([
        z.null(),
        z
          .string()
          .trim()
          .regex(OBJECT_ID_REGEX, 'Invalid assignee identifier.'),
      ])
      .optional(),
    expectedVersion: z
      .number()
      .int('expectedVersion must be an integer.')
      .min(0, 'expectedVersion must be zero or greater.')
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.status !== undefined ||
      data.adminNotes !== undefined ||
      data.handledBy !== undefined,
    {
      message:
        'At least one updatable field (status, adminNotes, or handledBy) is required.',
    }
  );
