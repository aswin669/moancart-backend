import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { adminReturnListQuerySchema, returnDecisionBodySchema } from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Admin Returns'], security: [{ bearerAuth: [] }], summary },
});

const adminReturnsController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('orders'));

  fastify.get('/', docs('Returns, newest first'), async (request, reply) => {
    const query = parseOrThrow(
      adminReturnListQuerySchema,
      request.query,
      'Invalid query parameters',
    );
    const { items, ...meta } = await fastify.di.adminReturnService.list(query);
    return reply.status(200).send({ status: 'success', data: items, meta });
  });

  fastify.patch(
    '/:id',
    docs('Accept, refuse or complete a return, and tell the customer'),
    async (request, reply) => {
      const { id } = parseOrThrow(idParamSchema, request.params, 'Invalid return ID');
      const body = parseOrThrow(returnDecisionBodySchema, request.body, 'Please check the return');
      const before = await fastify.di.adminReturnService.getById(id);
      const updated = await fastify.di.adminReturnService.decide(id, body);
      await logActivity(request, {
        action: 'returns.update',
        targetId: id,
        target: `${updated.item.name} (${updated.order.orderNumber})`,
        changes: changesBetween(before, updated, [
          'status',
          'reply',
          'refundAmount',
          'costRecovered',
        ]),
      });
      return reply.status(200).send({ status: 'success', data: updated });
    },
  );
};

export default adminReturnsController;
