import { z } from 'zod';

const PASSWORD_POLICY_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,128}$/;

export const passwordSchema = z
  .string({ required_error: 'Password is required.' })
  .min(10, 'Password must be at least 10 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .regex(
    PASSWORD_POLICY_REGEX,
    'Password must include uppercase, lowercase, number, and special character.'
  );

export const loginSchema = z
  .object({
    email: z
      .string({ required_error: 'Email is required.' })
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address.')
      .max(254, 'Email must not exceed 254 characters.'),
    password: z
      .string({ required_error: 'Password is required.' })
      .min(1, 'Password is required.')
      .max(128, 'Password must not exceed 128 characters.'),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required.' })
      .min(1, 'Current password is required.')
      .max(128, 'Password must not exceed 128 characters.'),
    newPassword: passwordSchema,
  })
  .strict()
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must differ from the current password.',
    path: ['newPassword'],
  });

export const resetPasswordSchema = z
  .object({
    token: z
      .string({ required_error: 'Reset token is required.' })
      .trim()
      .min(32, 'Reset token is invalid.')
      .max(512, 'Reset token is invalid.'),
    newPassword: passwordSchema,
  })
  .strict();

export const setupPasswordSchema = z
  .object({
    token: z
      .string({ required_error: 'Setup token is required.' })
      .trim()
      .min(32, 'Setup token is invalid.')
      .max(512, 'Setup token is invalid.'),
    newPassword: passwordSchema,
  })
  .strict();

export const adminIdParamsSchema = z
  .object({
    id: z
      .string({ required_error: 'Administrator ID is required.' })
      .trim()
      .regex(/^[a-fA-F0-9]{24}$/, 'Invalid administrator identifier.'),
  })
  .strict();
