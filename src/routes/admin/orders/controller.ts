import type { FastifyPluginAsync } from 'fastify';

import type { AdminOrderEntity, AdminOrderItemEntity } from '../../../domain/types/admin';
import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { parseOrThrow } from '../../../utils/validation';
import {
  adminOrderItemParamSchema,
  adminOrderListQuerySchema,
  adminOrderNumberParamSchema,
  changeOrderStatusBodySchema,
  supplierOrderBodySchema,
  trackingBodySchema,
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

  fastify.patch(
    '/:orderNumber/tracking',
    docs('Save the courier and tracking number the customer sees'),
    async (request, reply) => {
      const { orderNumber } = parseOrThrow(
        adminOrderNumberParamSchema,
        request.params,
        'Invalid order number',
      );
      const body = parseOrThrow(trackingBodySchema, request.body, 'Please check the tracking');
      const before = await fastify.di.adminOrderService.getByNumber(orderNumber);
      const order = await fastify.di.adminOrderService.setTracking(orderNumber, body);
      const changes = changesBetween(before, order, ['courier', 'trackingNumber', 'trackingUrl']);
      if (changes.length) {
        await logActivity(request, {
          action: 'orders.tracking',
          targetId: order.id,
          target: orderNumber,
          changes,
        });
      }
      return reply.status(200).send({ status: 'success', data: order });
    },
  );

  fastify.patch(
    '/:orderNumber/items/:itemId/supplier',
    docs('Note the order placed with the supplier for an item'),
    async (request, reply) => {
      const { orderNumber, itemId } = parseOrThrow(
        adminOrderItemParamSchema,
        request.params,
        'Invalid order item',
      );
      const body = parseOrThrow(
        supplierOrderBodySchema,
        request.body,
        'Please check the supplier order',
      );
      const before = await fastify.di.adminOrderService.getByNumber(orderNumber);
      const updated = await fastify.di.adminOrderService.setSupplierOrder(
        orderNumber,
        itemId,
        body,
      );
      const itemOf = (order: AdminOrderEntity) =>
        order.items.find((item) => item.id === itemId) as AdminOrderItemEntity;
      const changes = changesBetween(itemOf(before), itemOf(updated), [
        'supplierOrderNumber',
        'costPrice',
      ]);
      if (changes.length) {
        await logActivity(request, {
          action: 'orders.supplier',
          targetId: updated.id,
          target: orderNumber,
          changes,
        });
      }
      return reply.status(200).send({ status: 'success', data: updated });
    },
  );
};

export default adminOrdersController;
