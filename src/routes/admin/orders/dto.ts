import { z } from 'zod';

import { pageQuery } from '../../../utils/validation';

const statusSchema = z.enum(['PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED']);

export const adminOrderListQuerySchema = z.object({
  ...pageQuery,
  status: statusSchema.optional(),
});

export const adminOrderNumberParamSchema = z.object({
  orderNumber: z.string().trim().min(1).max(40),
});

export const changeOrderStatusBodySchema = z.object({ status: statusSchema });
