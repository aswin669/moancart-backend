import { z } from 'zod';

const amountSchema = z
  .number()
  .max(9_999_999, 'This amount is too high')
  .multipleOf(0.01, 'Amounts have at most two decimals');
const limitSchema = z
  .number()
  .int('Limits must be whole numbers')
  .min(1, 'A limit must be at least 1')
  .max(1_000_000, 'This limit is too high')
  .nullable();
const dateSchema = z
  .string()
  .datetime({ offset: true, message: 'Enter a valid date' })
  .transform((v) => new Date(v))
  .nullable();

export const createCouponBodySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,30}$/, 'A code has 3 to 30 letters, numbers or hyphens'),
  type: z.enum(['PERCENT', 'FIXED']),
  value: amountSchema.min(0.01, 'Enter how much the code takes off'),
  maxDiscount: amountSchema.min(0.01, 'The highest discount must be more than 0').nullable(),
  minSubtotal: amountSchema.min(0, 'The smallest order cannot be negative'),
  startsAt: dateSchema,
  expiresAt: dateSchema,
  usageLimit: limitSchema,
  perCustomerLimit: limitSchema,
  isActive: z.boolean(),
});

export const updateCouponBodySchema = createCouponBodySchema.partial();
