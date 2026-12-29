import { z } from 'zod';

const roleSchema = z.enum(['OWNER', 'MANAGER', 'ORDERS', 'CATALOG'], {
  errorMap: () => ({ message: 'Choose a role' }),
});
const nameSchema = z
  .string()
  .trim()
  .min(1, 'Enter a name')
  .max(120, 'This name is too long');

export const createMemberBodySchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  name: nameSchema,
  role: roleSchema,
});

export const updateMemberBodySchema = z.object({
  name: nameSchema.optional(),
  role: roleSchema.optional(),
  isActive: z.boolean().optional(),
});
