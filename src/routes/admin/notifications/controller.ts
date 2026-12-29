import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { NotFoundError } from '../../../utils/errors';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { createNotificationBodySchema } from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Admin Notifications'], security: [{ bearerAuth: [] }], summary },
});

const adminNotificationsController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('marketing'));

  fastify.get('/', docs('Messages shown to everyone'), async (_request, reply) => {
    const items = await fastify.di.notificationRepo.findStoreWide();
    return reply.status(200).send({ status: 'success', data: items });
  });

  fastify.post('/', docs('Show a message to everyone'), async (request, reply) => {
    const body = parseOrThrow(
      createNotificationBodySchema,
      request.body,
      'Please check the message',
    );
    const created = await fastify.di.notificationRepo.createStoreWide(body);
    await logActivity(request, {
      action: 'notifications.create',
      targetId: created.id,
      target: created.title,
    });
    return reply.status(201).send({ status: 'success', data: created });
  });

  fastify.delete('/:id', docs('Take a message away'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid message ID');
    const message = await fastify.di.notificationRepo.deleteStoreWide(params.id);
    if (!message) throw new NotFoundError('Message not found');
    await logActivity(request, {
      action: 'notifications.delete',
      targetId: message.id,
      target: message.title,
    });
    return reply
      .status(200)
      .send({ status: 'success', data: { id: params.id, deleted: true } });
  });
};

export default adminNotificationsController;
