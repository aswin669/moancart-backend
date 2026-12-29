import { z } from 'zod';

export const categorySlugParamSchema = z.object({
  slug: z.string().trim().min(1).max(120),
});
