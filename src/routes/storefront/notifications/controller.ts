import type { FastifyPluginAsync } from 'fastify';

import { currentUserIdOrNull, optionalAuth } from '../../../middleware/auth';

const storefrontNotificationsController: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    {
      preHandler: [optionalAuth],
      schema: {
        tags: ['Storefront Notifications'],
        summary: 'Store-wide messages, plus the customer’s own when signed in',
      },
    },
    async (request, reply) => {
      const items = await fastify.di.notificationService.list(currentUserIdOrNull(request));
      return reply.status(200).send({ status: 'success', data: items });
    },
  );
};

export default storefrontNotificationsController;
