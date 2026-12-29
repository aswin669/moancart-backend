import { z } from 'zod';

import { sitePathSchema } from '../../../utils/validation';

export const createNotificationBodySchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(100, 'This title is too long'),
  body: z.string().trim().min(1, 'Enter a message').max(500, 'This message is too long'),
  link: z.preprocess((v) => v || null, sitePathSchema.nullable()),
});
