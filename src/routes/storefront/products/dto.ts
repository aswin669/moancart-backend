import { z } from 'zod';

const flagSchema = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();
const priceSchema = z.coerce.number().min(0).max(9_999_999).optional();

export const productListQuerySchema = z.object({
  category: z.string().trim().min(1).max(120).optional(),
  search: z.string().trim().max(100).optional(),
  minPrice: priceSchema,
  maxPrice: priceSchema,
  onSale: flagSchema,
  inStock: flagSchema,
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(20),
});

export const productSlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(300),
});
