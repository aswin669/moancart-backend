import { z } from 'zod';

export const MAX_QTY = 20;

const qtySchema = z
  .number()
  .int()
  .min(1, 'Quantity must be at least 1')
  .max(MAX_QTY, `You can order up to ${MAX_QTY} of one item`);

export const addCartItemBodySchema = z.object({
  productId: z.string().cuid(),
  size: z.string().trim().max(40).nullable().optional(),
  qty: qtySchema.default(1),
});

export const updateCartItemQtyBodySchema = z.object({ qty: qtySchema });

export const cartItemIdParamSchema = z.object({ itemId: z.string().cuid() });

export const applyCouponBodySchema = z.object({
  code: z.string().trim().min(1, 'Enter a code').max(40, 'This code is not valid').toUpperCase(),
});

/** Knowing the id is what gives access to a guest cart, so short ones are refused. */
export const guestIdSchema = z
  .string()
  .regex(/^guest-[A-Za-z0-9-]{16,80}$/);
