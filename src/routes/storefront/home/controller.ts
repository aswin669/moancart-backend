import type { FastifyPluginAsync } from 'fastify';

const storefrontHomeController: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    {
      schema: {
        tags: ['Storefront Home'],
        summary: 'Banners, categories, deals, featured and new products in one call',
      },
    },
    async (_request, reply) => {
      const data = await fastify.di.storefrontHomeService.getHome();
      return reply.status(200).send({ status: 'success', data });
    },
  );
};

export default storefrontHomeController;
