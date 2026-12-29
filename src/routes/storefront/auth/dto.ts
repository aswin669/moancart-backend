import { z } from 'zod';

import { passwordSchema, phoneSchema } from '../../../utils/validation';

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Please enter your name')
  .max(120, 'Name is too long');
const optionalPhone = z.preprocess(
  (v) => (v === '' ? null : v),
  phoneSchema.nullable().optional(),
);
const emailSchema = z.string().trim().email('Enter a valid email address').max(254);

export const registerBodySchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: optionalPhone,
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(200),
});

export const refreshTokenBodySchema = z.object({
  refreshToken: z.string().trim().min(1).max(200),
});

export const forgotPasswordBodySchema = z.object({ email: emailSchema });

export const resetPasswordBodySchema = z.object({
  token: z.string().trim().min(1).max(200),
  password: passwordSchema,
});

export const updateProfileBodySchema = z.object({
  name: nameSchema.optional(),
  phone: optionalPhone,
});
