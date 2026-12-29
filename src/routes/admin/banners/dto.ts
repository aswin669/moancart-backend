import { z } from 'zod';

import { imageSchema, optionalText, sitePathSchema } from '../../../utils/validation';

export const createBannerBodySchema = z.object({
  eyebrow: optionalText(40),
  title: z.string().trim().min(1, 'Enter a title').max(40, 'This title is too long'),
  subtitle: optionalText(60),
  ctaLabel: z
    .string()
    .trim()
    .min(1, 'Enter the button text')
    .max(24, 'This button text is too long'),
  ctaLink: sitePathSchema,
  image: imageSchema,
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(10_000),
});

export const updateBannerBodySchema = createBannerBodySchema.partial();
