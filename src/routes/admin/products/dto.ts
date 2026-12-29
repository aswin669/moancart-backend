import { z } from 'zod';

import { imageSchema, optionalText, pageQuery, videoSchema } from '../../../utils/validation';

const statusSchema = z.enum(['Active', 'Draft', 'Archived']);
const priceSchema = z
  .number()
  .min(0.01, 'Enter a price')
  .max(9_999_999, 'This price is too high')
  .multipleOf(0.01, 'Prices have at most two decimals');

export const adminProductListQuerySchema = z.object({
  ...pageQuery,
  categoryId: z.string().cuid().optional(),
  status: statusSchema.optional(),
  stock: z.enum(['low', 'out']).optional(),
});

const stockSchema = z
  .number()
  .int('Stock must be a whole number')
  .min(0, 'Stock cannot be negative')
  .max(1_000_000, 'This stock is too high');

const sizeSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name for each size').max(40, 'This size is too long'),
  stock: stockSchema,
});

const supplierUrlSchema = z
  .string()
  .trim()
  .max(1000, 'This link is too long')
  .regex(/^https?:\/\/[^\s/]+\.\S+$/i, 'Paste the whole link, starting with https://');

const productFields = z.object({
  categoryId: z.string().cuid('Choose a category'),
  name: z.string().trim().min(1, 'Enter a name').max(200, 'This name is too long'),
  sku: z.string().trim().min(1, 'Enter a SKU').max(60, 'This SKU is too long'),
  description: optionalText(5000),
  price: priceSchema,
  oldPrice: priceSchema.nullable(),
  stock: stockSchema,
  status: statusSchema,
  isDeal: z.boolean(),
  isFeatured: z.boolean(),
  image: imageSchema,
  gallery: z.array(imageSchema).max(9, 'Add at most 9 more pictures'),
  video: videoSchema.nullable(),
  supplierUrl: supplierUrlSchema.nullable(),
  costPrice: priceSchema.nullable(),
  specs: z
    .record(z.string().trim().min(1).max(60), z.string().trim().min(1).max(300))
    .refine((v) => Object.keys(v).length <= 30, 'Add at most 30 details'),
  sizes: z
    .array(sizeSchema)
    .max(30, 'Add at most 30 sizes')
    .refine(
      (v) => new Set(v.map((size) => size.name.toLowerCase())).size === v.length,
      'Each size can be listed only once',
    ),
});

export const createProductBodySchema = productFields.partial({
  sku: true,
  video: true,
  stock: true,
  supplierUrl: true,
  costPrice: true,
});

export const updateProductBodySchema = productFields.partial().extend({
  /** The stock the form was opened with. */
  expectedStock: z.number().int().min(0).optional(),
  expectedSizes: z.array(sizeSchema).optional(),
});
