import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { parseOrThrow } from '../../../utils/validation';
import {
  adminOrderListQuerySchema,
  adminOrderNumberParamSchema,
  changeOrderStatusBodySchema,
} from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Admin Orders'], security: [{ bearerAuth: [] }], summary },
});

const adminOrdersController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('orders'));

  fastify.get('/', docs('Orders, newest first'), async (request, reply) => {
    const query = parseOrThrow(
      adminOrderListQuerySchema,
      request.query,
      'Invalid query parameters',
    );
    const { items, ...meta } = await fastify.di.adminOrderService.list(query);
    return reply.status(200).send({ status: 'success', data: items, meta });
  });

  fastify.get('/:orderNumber', docs('One order'), async (request, reply) => {
    const params = parseOrThrow(
      adminOrderNumberParamSchema,
      request.params,
      'Invalid order number',
    );
    const order = await fastify.di.adminOrderService.getByNumber(params.orderNumber);
    return reply.status(200).send({ status: 'success', data: order });
  });

  fastify.patch(
    '/:orderNumber/status',
    docs('Move an order on; cancelling returns its stock'),
    async (request, reply) => {
      const params = parseOrThrow(
        adminOrderNumberParamSchema,
        request.params,
        'Invalid order number',
      );
      const body = parseOrThrow(
        changeOrderStatusBodySchema,
        request.body,
        'Invalid status payload',
      );
      const before = await fastify.di.adminOrderService.getByNumber(params.orderNumber);
      const order = await fastify.di.adminOrderService.changeStatus(
        params.orderNumber,
        body.status,
      );
      await logActivity(request, {
        action: 'orders.status',
        targetId: order.id,
        target: order.orderNumber,
        changes: changesBetween(before, { ...order, status: body.status }, ['status']),
      });
      return reply.status(200).send({ status: 'success', data: order });
    },
  );
};

export default adminOrdersController;
