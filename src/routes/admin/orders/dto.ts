import { z } from 'zod';

import { optionalText, pageQuery, webLinkSchema } from '../../../utils/validation';

const statusSchema = z.enum(['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED']);

export const adminOrderListQuerySchema = z.object({
  ...pageQuery,
  status: statusSchema.optional(),
});

export const adminOrderNumberParamSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
});

export const changeOrderStatusBodySchema = z.object({ status: statusSchema });

export const trackingBodySchema = z.object({
  courier: optionalText(60),
  trackingNumber: optionalText(60),
  trackingUrl: webLinkSchema.nullable(),
});

export const adminOrderItemParamSchema = adminOrderNumberParamSchema.extend({
  itemId: z.string().cuid(),
});

export const supplierOrderBodySchema = z.object({
  supplierOrderNumber: optionalText(60),
  costPrice: z
    .number()
    .min(0, 'The cost cannot be negative')
    .max(9_999_999, 'This cost is too high')
    .multipleOf(0.01, 'Prices have at most two decimals')
    .nullable(),
});
