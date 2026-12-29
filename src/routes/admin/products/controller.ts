import type { FastifyPluginAsync } from 'fastify';

import type { AdminProductEntity } from '../../../domain/types/admin';
import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import {
  adminProductListQuerySchema,
  createProductBodySchema,
  updateProductBodySchema,
} from './dto';

const LOGGED_FIELDS = [
  'name',
  'sku',
  'description',
  'price',
  'oldPrice',
  'stock',
  'status',
  'categoryName',
  'isDeal',
  'isFeatured',
  'image',
  'gallery',
  'video',
  'specs',
  'sizes',
  'supplierUrl',
  'costPrice',
] as const;

/** As it is written in the activity log. */
const logged = (product: AdminProductEntity) => ({
  ...product,
  categoryName: product.category.name,
  sizes: product.sizes.map((size) => `${size.name}: ${size.stock}`),
});

const docs = (summary: string) => ({
  schema: { tags: ['Admin Products'], security: [{ bearerAuth: [] }], summary },
});

const adminProductsController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('catalog'));

  fastify.get('/', docs('Products of every status'), async (request, reply) => {
    const query = parseOrThrow(
      adminProductListQuerySchema,
      request.query,
      'Invalid query parameters',
    );
    const { items, ...meta } = await fastify.di.adminProductService.list(query);
    return reply.status(200).send({ status: 'success', data: items, meta });
  });

  fastify.get('/:id', docs('One product'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid product ID');
    const item = await fastify.di.adminProductService.getById(params.id);
    return reply.status(200).send({ status: 'success', data: item });
  });

  fastify.post('/', docs('Add a product'), async (request, reply) => {
    const body = parseOrThrow(
      createProductBodySchema,
      request.body,
      'Please check the product details',
    );
    const created = await fastify.di.adminProductService.create(body);
    await logActivity(request, {
      action: 'products.create',
      targetId: created.id,
      target: created.name,
    });
    return reply.status(201).send({ status: 'success', data: created });
  });

  fastify.patch('/:id', docs('Change a product'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid product ID');
    const body = parseOrThrow(
      updateProductBodySchema,
      request.body,
      'Please check the product details',
    );
    const before = await fastify.di.adminProductService.getById(params.id);
    const updated = await fastify.di.adminProductService.update(params.id, body);
    const changes = changesBetween(
      logged(before),
      logged(updated),
      LOGGED_FIELDS,
    );
    if (changes.length) {
      await logActivity(request, {
        action: 'products.update',
        targetId: updated.id,
        target: updated.name,
        changes,
      });
    }
    return reply.status(200).send({ status: 'success', data: updated });
  });

  fastify.delete('/:id', docs('Delete a product'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid product ID');
    const before = await fastify.di.adminProductService.getById(params.id);
    await fastify.di.adminProductService.delete(params.id);
    await logActivity(request, {
      action: 'products.delete',
      targetId: params.id,
      target: before.name,
    });
    return reply
      .status(200)
      .send({ status: 'success', data: { id: params.id, deleted: true } });
  });
};

export default adminProductsController;
