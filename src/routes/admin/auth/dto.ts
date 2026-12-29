import { z } from 'zod';

import { passwordSchema } from '../../../utils/validation';

export const adminLoginBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(1, 'Enter your password').max(200),
});

export const adminRefreshBodySchema = z.object({
  refreshToken: z.string().trim().min(1).max(200),
});

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: passwordSchema,
});
