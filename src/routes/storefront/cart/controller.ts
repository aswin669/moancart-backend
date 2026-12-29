import type { FastifyPluginAsync, FastifyRequest } from 'fastify';

import type { CartIdentity } from '../../../domain/types/cart';
import {
  currentUserId,
  currentUserIdOrNull,
  optionalAuth,
  requireAuth,
} from '../../../middleware/auth';
import { LIMITS } from '../../../middleware/rateLimits';
import { parseOrThrow } from '../../../utils/validation';
import {
  addCartItemBodySchema,
  applyCouponBodySchema,
  cartItemIdParamSchema,
  guestIdSchema,
  updateCartItemQtyBodySchema,
} from './dto';

function guestIdFrom(request: FastifyRequest): string | null {
  const raw = request.headers['x-cart-id'];
  if (raw === undefined) return null;
  return parseOrThrow(guestIdSchema, raw, 'Invalid cart id');
}

function resolveCartIdentity(request: FastifyRequest): CartIdentity {
  return { userId: currentUserIdOrNull(request), guestId: guestIdFrom(request) };
}

const storefrontCartController: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    {
      preHandler: [optionalAuth],
      schema: {
        tags: ['Storefront Cart'],
        summary: 'Get the signed-in or guest (x-cart-id) cart with live prices and stock',
      },
    },
    async (request, reply) => {
      const cart = await fastify.di.cartService.getCart(resolveCartIdentity(request));
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );

  fastify.post(
    '/items',
    {
      config: LIMITS.shopping,
      preHandler: [optionalAuth],
      schema: { tags: ['Storefront Cart'], summary: 'Add an item to the cart' },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        addCartItemBodySchema,
        request.body,
        'Invalid cart item payload',
      );
      const cart = await fastify.di.cartService.addItem(resolveCartIdentity(request), body);
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );

  fastify.patch(
    '/items/:itemId',
    {
      config: LIMITS.shopping,
      preHandler: [optionalAuth],
      schema: { tags: ['Storefront Cart'], summary: 'Change the quantity of a cart item' },
    },
    async (request, reply) => {
      const params = parseOrThrow(
        cartItemIdParamSchema,
        request.params,
        'Invalid cart item ID',
      );
      const body = parseOrThrow(
        updateCartItemQtyBodySchema,
        request.body,
        'Invalid quantity payload',
      );
      const cart = await fastify.di.cartService.updateItemQty(
        resolveCartIdentity(request),
        params.itemId,
        body.qty,
      );
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );

  fastify.delete(
    '/items/:itemId',
    {
      preHandler: [optionalAuth],
      schema: { tags: ['Storefront Cart'], summary: 'Remove an item from the cart' },
    },
    async (request, reply) => {
      const params = parseOrThrow(
        cartItemIdParamSchema,
        request.params,
        'Invalid cart item ID',
      );
      const cart = await fastify.di.cartService.removeItem(
        resolveCartIdentity(request),
        params.itemId,
      );
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );

  fastify.delete(
    '/',
    {
      preHandler: [optionalAuth],
      schema: { tags: ['Storefront Cart'], summary: 'Empty the cart' },
    },
    async (request, reply) => {
      const cart = await fastify.di.cartService.clearCart(resolveCartIdentity(request));
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );

  fastify.post(
    '/coupon',
    {
      config: LIMITS.coupon,
      preHandler: [optionalAuth],
      schema: { tags: ['Storefront Cart'], summary: 'Use a coupon code' },
    },
    async (request, reply) => {
      const body = parseOrThrow(applyCouponBodySchema, request.body, 'Enter a code');
      const cart = await fastify.di.cartService.applyCoupon(
        resolveCartIdentity(request),
        body.code,
      );
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );

  fastify.delete(
    '/coupon',
    {
      preHandler: [optionalAuth],
      schema: { tags: ['Storefront Cart'], summary: 'Take the coupon off' },
    },
    async (request, reply) => {
      const cart = await fastify.di.cartService.removeCoupon(resolveCartIdentity(request));
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );

  fastify.post(
    '/merge',
    {
      config: LIMITS.shopping,
      preHandler: [requireAuth],
      schema: {
        tags: ['Storefront Cart'],
        security: [{ bearerAuth: [] }],
        summary: 'Move the guest cart (x-cart-id) into the signed-in customer’s',
      },
    },
    async (request, reply) => {
      const cart = await fastify.di.cartService.mergeCart(
        currentUserId(request),
        guestIdFrom(request),
      );
      return reply.status(200).send({ status: 'success', data: cart });
    },
  );
};

export default storefrontCartController;
