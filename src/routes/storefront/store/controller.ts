import type { FastifyPluginAsync } from 'fastify';

const storefrontStoreController: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    {
      schema: {
        tags: ['Storefront Store'],
        summary: 'Contact details, delivery charge and return terms; null until filled in',
      },
    },
    async (_request, reply) => {
      const store = await fastify.di.storeService.getPublic();
      return reply.status(200).send({ status: 'success', data: store });
    },
  );
};

export default storefrontStoreController;
