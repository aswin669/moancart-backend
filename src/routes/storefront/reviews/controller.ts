import type { FastifyPluginAsync } from 'fastify';

import { currentUserId, requireAuth } from '../../../middleware/auth';
import { LIMITS } from '../../../middleware/rateLimits';
import { parseOrThrow } from '../../../utils/validation';
import { ownReviewQuerySchema, reviewListQuerySchema, saveReviewBodySchema } from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Storefront Reviews'], security: [{ bearerAuth: [] }], summary },
});

const storefrontReviewsController: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    { schema: { tags: ['Storefront Reviews'], summary: 'Reviews of one product' } },
    async (request, reply) => {
      const query = parseOrThrow(
        reviewListQuerySchema,
        request.query,
        'Invalid query parameters',
      );
      const page = await fastify.di.reviewService.list(query.productId, query.page);
      return reply.status(200).send({ status: 'success', data: page });
    },
  );

  fastify.get(
    '/mine',
    { preHandler: [requireAuth], ...docs('The customer’s own review of a product') },
    async (request, reply) => {
      const query = parseOrThrow(
        ownReviewQuerySchema,
        request.query,
        'Invalid query parameters',
      );
      const own = await fastify.di.reviewService.mine(currentUserId(request), query.productId);
      return reply.status(200).send({ status: 'success', data: own });
    },
  );

  fastify.post(
    '/',
    {
      config: LIMITS.review,
      preHandler: [requireAuth],
      ...docs('Write or change a review of a delivered product'),
    },
    async (request, reply) => {
      const { productId, ...input } = parseOrThrow(
        saveReviewBodySchema,
        request.body,
        'Please check your review',
      );
      const saved = await fastify.di.reviewService.save(
        currentUserId(request),
        productId,
        input,
      );
      return reply.status(200).send({ status: 'success', data: saved });
    },
  );

  fastify.delete(
    '/mine',
    { preHandler: [requireAuth], ...docs('Delete the customer’s own review') },
    async (request, reply) => {
      const query = parseOrThrow(
        ownReviewQuerySchema,
        request.query,
        'Invalid query parameters',
      );
      await fastify.di.reviewService.delete(currentUserId(request), query.productId);
      return reply.status(200).send({ status: 'success', data: { deleted: true } });
    },
  );
};

export default storefrontReviewsController;
