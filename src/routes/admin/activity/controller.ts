import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { requireArea } from '../../../middleware/auth';
import { pageQuery, parseOrThrow } from '../../../utils/validation';

const activityQuerySchema = z.object({
  ...pageQuery,
  adminId: z.string().cuid().optional(),
  area: z
    .enum([
      'auth',
      'products',
      'categories',
      'reviews',
      'coupons',
      'banners',
      'orders',
      'returns',
      'customers',
      'notifications',
      'store',
      'team',
    ])
    .optional(),
});

const adminActivityController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('activity'));

  fastify.get(
    '/',
    {
      schema: {
        tags: ['Admin Activity'],
        security: [{ bearerAuth: [] }],
        summary: 'What admins did, newest first',
      },
    },
    async (request, reply) => {
      const { page, limit, ...filter } = parseOrThrow(
        activityQuerySchema,
        request.query,
        'Invalid query parameters',
      );
      const [items, total] = await Promise.all([
        fastify.di.adminActivityRepo.find(filter, { skip: (page - 1) * limit, take: limit }),
        fastify.di.adminActivityRepo.count(filter),
      ]);
      return reply.status(200).send({
        status: 'success',
        data: items,
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    },
  );
};

export default adminActivityController;
