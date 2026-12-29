import type { FastifyPluginAsync } from 'fastify';

import { currentUserId, requireAuth } from '../../../middleware/auth';
import { LIMITS } from '../../../middleware/rateLimits';
import { parseOrThrow } from '../../../utils/validation';
import {
  orderNumberParamSchema,
  placeOrderBodySchema,
  requestReturnBodySchema,
} from './dto';

const storefrontOrdersController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireAuth);

  fastify.post(
    '/',
    {
      config: LIMITS.placeOrder,
      schema: {
        tags: ['Storefront Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Place an order from the cart (cash on delivery)',
      },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        placeOrderBodySchema,
        request.body,
        'Please check your delivery details',
      );
      const order = await fastify.di.orderService.place(currentUserId(request), body);
      return reply.status(201).send({ status: 'success', data: order });
    },
  );

  fastify.get(
    '/',
    {
      schema: {
        tags: ['Storefront Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'The customer’s orders, newest first',
      },
    },
    async (request, reply) => {
      const items = await fastify.di.orderService.list(currentUserId(request));
      return reply.status(200).send({ status: 'success', data: items });
    },
  );

  fastify.get(
    '/:orderNumber',
    {
      schema: {
        tags: ['Storefront Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'One of the customer’s orders',
      },
    },
    async (request, reply) => {
      const params = parseOrThrow(
        orderNumberParamSchema,
        request.params,
        'Invalid order number',
      );
      const order = await fastify.di.orderService.getByNumber(
        currentUserId(request),
        params.orderNumber,
      );
      return reply.status(200).send({ status: 'success', data: order });
    },
  );

  fastify.post(
    '/:orderNumber/cancel',
    {
      config: LIMITS.placeOrder,
      schema: {
        tags: ['Storefront Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancel an order that has not been shipped, and return its stock',
      },
    },
    async (request, reply) => {
      const params = parseOrThrow(
        orderNumberParamSchema,
        request.params,
        'Invalid order number',
      );
      const order = await fastify.di.orderService.cancel(
        currentUserId(request),
        params.orderNumber,
      );
      return reply.status(200).send({ status: 'success', data: order });
    },
  );

  fastify.post(
    '/:orderNumber/returns',
    {
      config: LIMITS.returns,
      schema: {
        tags: ['Storefront Orders'],
        security: [{ bearerAuth: [] }],
        summary: 'Ask to return an item of a delivered order',
      },
    },
    async (request, reply) => {
      const params = parseOrThrow(
        orderNumberParamSchema,
        request.params,
        'Invalid order number',
      );
      const body = parseOrThrow(
        requestReturnBodySchema,
        request.body,
        'Please check your return',
      );
      const order = await fastify.di.orderService.requestReturn(
        currentUserId(request),
        params.orderNumber,
        body,
      );
      return reply.status(201).send({ status: 'success', data: order });
    },
  );
};

export default storefrontOrdersController;
