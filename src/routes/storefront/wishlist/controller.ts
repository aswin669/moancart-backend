import type { FastifyPluginAsync } from 'fastify';

import { currentUserId, requireAuth } from '../../../middleware/auth';
import { LIMITS } from '../../../middleware/rateLimits';
import { parseOrThrow } from '../../../utils/validation';
import { toggleWishlistBodySchema } from './dto';

const storefrontWishlistController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireAuth);

  fastify.get(
    '/',
    {
      schema: {
        tags: ['Storefront Wishlist'],
        security: [{ bearerAuth: [] }],
        summary: 'Products on the wishlist, newest first',
      },
    },
    async (request, reply) => {
      const items = await fastify.di.wishlistService.list(currentUserId(request));
      return reply.status(200).send({ status: 'success', data: items });
    },
  );

  fastify.post(
    '/toggle',
    {
      config: LIMITS.shopping,
      schema: {
        tags: ['Storefront Wishlist'],
        security: [{ bearerAuth: [] }],
        summary: 'Add the product, or remove it if already there',
      },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        toggleWishlistBodySchema,
        request.body,
        'Invalid wishlist payload',
      );
      const result = await fastify.di.wishlistService.toggle(
        currentUserId(request),
        body.productId,
      );
      return reply.status(200).send({ status: 'success', data: result });
    },
  );
};

export default storefrontWishlistController;
