import { z } from 'zod';

import { pageQuery } from '../../../utils/validation';

const statusSchema = z.enum(['ACTIVE', 'BLOCKED']);

export const adminCustomerListQuerySchema = z.object({
  ...pageQuery,
  status: statusSchema.optional(),
});

export const changeCustomerStatusBodySchema = z.object({ status: statusSchema });
