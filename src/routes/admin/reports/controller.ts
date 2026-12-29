import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import { requireArea } from '../../../middleware/auth';
import { parseOrThrow } from '../../../utils/validation';

const profitQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(36).default(12),
});

const adminReportsController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('dashboard'));

  fastify.get(
    '/profit',
    {
      schema: {
        tags: ['Admin Reports'],
        security: [{ bearerAuth: [] }],
        summary: 'Sales, refunds, cost and profit of each month, newest first',
      },
    },
    async (request, reply) => {
      const { months } = parseOrThrow(
        profitQuerySchema,
        request.query,
        'Invalid query parameters',
      );
      const data = await fastify.di.adminReportService.profit(months);
      return reply.status(200).send({ status: 'success', data });
    },
  );
};

export default adminReportsController;
