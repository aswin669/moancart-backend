import { z } from 'zod';

const productId = z.string().cuid();

export const reviewListQuerySchema = z.object({
  productId,
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const ownReviewQuerySchema = z.object({ productId });

export const saveReviewBodySchema = z.object({
  productId,
  rating: z
    .number({ required_error: 'Choose 1 to 5 stars' })
    .int()
    .min(1, 'Choose 1 to 5 stars')
    .max(5, 'Choose 1 to 5 stars'),
  comment: z
    .string()
    .trim()
    .max(2000, 'Please use at most 2000 characters')
    .nullish()
    .transform((v) => v || null),
});
