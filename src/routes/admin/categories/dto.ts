import { z } from 'zod';

import { imageSchema, optionalText } from '../../../utils/validation';

export const createCategoryBodySchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120, 'This name is too long'),
  icon: imageSchema.nullable(),
  description: optionalText(500),
  status: z.enum(['Active', 'Inactive']),
  sortOrder: z.number().int().min(0).max(10_000),
});

export const updateCategoryBodySchema = createCategoryBodySchema.partial();
