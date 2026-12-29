import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { createCouponBodySchema, updateCouponBodySchema } from './dto';

const LOGGED_FIELDS = [
  'code',
  'type',
  'value',
  'maxDiscount',
  'minSubtotal',
  'startsAt',
  'expiresAt',
  'usageLimit',
  'perCustomerLimit',
  'isActive',
] as const;

const docs = (summary: string) => ({
  schema: { tags: ['Admin Coupons'], security: [{ bearerAuth: [] }], summary },
});

const adminCouponsController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('marketing'));

  fastify.get('/', docs('Every coupon, newest first'), async (_request, reply) => {
    const items = await fastify.di.adminCouponService.list();
    return reply.status(200).send({ status: 'success', data: items });
  });

  fastify.post('/', docs('Add a coupon'), async (request, reply) => {
    const body = parseOrThrow(
      createCouponBodySchema,
      request.body,
      'Please check the coupon details',
    );
    const created = await fastify.di.adminCouponService.create(body);
    await logActivity(request, {
      action: 'coupons.create',
      targetId: created.id,
      target: created.code,
    });
    return reply.status(201).send({ status: 'success', data: created });
  });

  fastify.patch('/:id', docs('Change a coupon'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid coupon ID');
    const body = parseOrThrow(
      updateCouponBodySchema,
      request.body,
      'Please check the coupon details',
    );
    const before = await fastify.di.adminCouponService.getById(params.id);
    const updated = await fastify.di.adminCouponService.update(params.id, body);
    const changes = changesBetween(before, updated, LOGGED_FIELDS);
    if (changes.length) {
      await logActivity(request, {
        action: 'coupons.update',
        targetId: updated.id,
        target: updated.code,
        changes,
      });
    }
    return reply.status(200).send({ status: 'success', data: updated });
  });

  fastify.delete('/:id', docs('Delete a coupon'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid coupon ID');
    const before = await fastify.di.adminCouponService.getById(params.id);
    await fastify.di.adminCouponService.delete(params.id);
    await logActivity(request, {
      action: 'coupons.delete',
      targetId: params.id,
      target: before.code,
    });
    return reply
      .status(200)
      .send({ status: 'success', data: { id: params.id, deleted: true } });
  });
};

export default adminCouponsController;
