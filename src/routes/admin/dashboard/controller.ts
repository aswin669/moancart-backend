import type { FastifyPluginAsync } from 'fastify';

import { requireArea } from '../../../middleware/auth';

const adminDashboardController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('dashboard'));

  fastify.get(
    '/',
    {
      schema: {
        tags: ['Admin Dashboard'],
        security: [{ bearerAuth: [] }],
        summary: 'Sales, new orders, low stock and the last 30 days',
      },
    },
    async (_request, reply) => {
      const data = await fastify.di.adminDashboardService.get();
      return reply.status(200).send({ status: 'success', data });
    },
  );
};

export default adminDashboardController;
