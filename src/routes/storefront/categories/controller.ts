import type { FastifyPluginAsync } from 'fastify';

import { parseOrThrow } from '../../../utils/validation';
import { categorySlugParamSchema } from './dto';

const storefrontCategoriesController: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    { schema: { tags: ['Storefront Categories'], summary: 'Active categories' } },
    async (_request, reply) => {
      const items = await fastify.di.storefrontCategoryService.listActive();
      return reply.status(200).send({ status: 'success', data: items });
    },
  );

  fastify.get(
    '/:slug',
    { schema: { tags: ['Storefront Categories'], summary: 'One category by slug' } },
    async (request, reply) => {
      const params = parseOrThrow(
        categorySlugParamSchema,
        request.params,
        'Invalid category slug',
      );
      const item = await fastify.di.storefrontCategoryService.getActiveBySlug(params.slug);
      return reply.status(200).send({ status: 'success', data: item });
    },
  );
};

export default storefrontCategoriesController;
