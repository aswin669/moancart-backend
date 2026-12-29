import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { adminCustomerListQuerySchema, changeCustomerStatusBodySchema } from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Admin Customers'], security: [{ bearerAuth: [] }], summary },
});

const adminCustomersController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('customers'));

  fastify.get('/', docs('Customers with their orders and spending'), async (request, reply) => {
    const query = parseOrThrow(
      adminCustomerListQuerySchema,
      request.query,
      'Invalid query parameters',
    );
    const { items, ...meta } = await fastify.di.adminCustomerService.list(query);
    return reply.status(200).send({ status: 'success', data: items, meta });
  });

  fastify.patch('/:id/status', docs('Block or unblock a customer'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid customer ID');
    const body = parseOrThrow(
      changeCustomerStatusBodySchema,
      request.body,
      'Invalid status payload',
    );
    const customer = await fastify.di.adminCustomerService.setStatus(params.id, body.status);
    await logActivity(request, {
      action: body.status === 'BLOCKED' ? 'customers.block' : 'customers.unblock',
      targetId: customer.id,
      target: customer.email,
    });
    return reply.status(200).send({ status: 'success', data: customer });
  });
};

export default adminCustomersController;
