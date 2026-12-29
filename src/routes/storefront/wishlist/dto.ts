import { z } from 'zod';

export const toggleWishlistBodySchema = z.object({
  productId: z.string().cuid(),
});
