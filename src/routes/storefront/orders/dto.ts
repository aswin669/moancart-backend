import { z } from 'zod';

import { optionalText, phoneSchema } from '../../../utils/validation';

const required = (message: string, max = 200) =>
  z.string().trim().min(1, message).max(max, message);

export const placeOrderBodySchema = z.object({
  address: z.object({
    name: required('Enter the name for delivery', 120),
    phone: phoneSchema,
    line1: required('Enter your address'),
    line2: z
      .string()
      .trim()
      .max(200)
      .nullish()
      .transform((v) => v || null),
    city: required('Enter your city', 100),
    state: required('Enter your state', 100),
    postalCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9 -]{2,11}$/, 'Enter a valid postal code'),
    country: required('Enter your country', 80),
  }),
  paymentMethod: z.literal('COD').default('COD'),
  expectedTotal: z.number().min(0),
});

export const requestReturnBodySchema = z.object({
  itemId: z.string().cuid(),
  qty: z.number().int().min(1).max(1000),
  reason: z.enum(['DAMAGED', 'WRONG_ITEM', 'SIZE', 'NOT_AS_DESCRIBED', 'OTHER'], {
    message: 'Choose a reason',
  }),
  details: optionalText(1000),
  refundTo: optionalText(100),
});

export const orderNumberParamSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
});
