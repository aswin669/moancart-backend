import { z } from 'zod';

import { pageQuery } from '../../../utils/validation';

export const adminReviewListQuerySchema = z.object({
  ...pageQuery,
  rating: z.coerce.number().int().min(1).max(5).optional(),
  isHidden: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const setReviewHiddenBodySchema = z.object({ isHidden: z.boolean() });
