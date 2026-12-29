import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { adminReviewListQuerySchema, setReviewHiddenBodySchema } from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Admin Reviews'], security: [{ bearerAuth: [] }], summary },
});

const adminReviewsController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('catalog'));

  fastify.get('/', docs('Reviews, newest first'), async (request, reply) => {
    const query = parseOrThrow(
      adminReviewListQuerySchema,
      request.query,
      'Invalid query parameters',
    );
    const { items, ...meta } = await fastify.di.adminReviewService.list(query);
    return reply.status(200).send({ status: 'success', data: items, meta });
  });

  fastify.patch('/:id', docs('Hide a review, or show it again'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid review ID');
    const { isHidden } = parseOrThrow(
      setReviewHiddenBodySchema,
      request.body,
      'Invalid review payload',
    );
    const review = await fastify.di.adminReviewService.setHidden(params.id, isHidden);
    await logActivity(request, {
      action: isHidden ? 'reviews.hide' : 'reviews.show',
      targetId: review.id,
      target: `${review.product.name} (${review.customer.name})`,
    });
    return reply.status(200).send({ status: 'success', data: review });
  });
};

export default adminReviewsController;
