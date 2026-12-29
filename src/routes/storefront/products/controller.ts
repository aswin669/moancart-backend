import type { FastifyPluginAsync } from 'fastify';

import { parseOrThrow } from '../../../utils/validation';
import { productListQuerySchema, productSlugParamSchema } from './dto';

const storefrontProductsController: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    '/',
    {
      schema: {
        tags: ['Storefront Products'],
        summary: 'Search, filter, sort and page through products',
      },
    },
    async (request, reply) => {
      const query = parseOrThrow(
        productListQuerySchema,
        request.query,
        'Invalid query parameters',
      );
      const { items, ...meta } = await fastify.di.storefrontProductService.list(query);
      return reply.status(200).send({ status: 'success', data: items, meta });
    },
  );

  fastify.get(
    '/:slug',
    {
      schema: {
        tags: ['Storefront Products'],
        summary: 'One product by slug, with related products',
      },
    },
    async (request, reply) => {
      const params = parseOrThrow(
        productSlugParamSchema,
        request.params,
        'Invalid product slug',
      );
      const item = await fastify.di.storefrontProductService.getBySlug(params.slug);
      return reply.status(200).send({ status: 'success', data: item });
    },
  );
};

export default storefrontProductsController;
