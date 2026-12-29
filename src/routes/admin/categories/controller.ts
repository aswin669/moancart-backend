import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { createCategoryBodySchema, updateCategoryBodySchema } from './dto';

const LOGGED_FIELDS = ['name', 'icon', 'description', 'status', 'sortOrder'] as const;

const docs = (summary: string) => ({
  schema: { tags: ['Admin Categories'], security: [{ bearerAuth: [] }], summary },
});

const adminCategoriesController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('catalog'));

  fastify.get('/', docs('Every category, hidden ones included'), async (_request, reply) => {
    const items = await fastify.di.adminCategoryService.list();
    return reply.status(200).send({ status: 'success', data: items });
  });

  fastify.post('/', docs('Add a category'), async (request, reply) => {
    const body = parseOrThrow(
      createCategoryBodySchema,
      request.body,
      'Please check the category details',
    );
    const created = await fastify.di.adminCategoryService.create(body);
    await logActivity(request, {
      action: 'categories.create',
      targetId: created.id,
      target: created.name,
    });
    return reply.status(201).send({ status: 'success', data: created });
  });

  fastify.patch('/:id', docs('Change a category'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid category ID');
    const body = parseOrThrow(
      updateCategoryBodySchema,
      request.body,
      'Please check the category details',
    );
    const before = await fastify.di.adminCategoryService.getById(params.id);
    const updated = await fastify.di.adminCategoryService.update(params.id, body);
    const changes = changesBetween(before, updated, LOGGED_FIELDS);
    if (changes.length) {
      await logActivity(request, {
        action: 'categories.update',
        targetId: updated.id,
        target: updated.name,
        changes,
      });
    }
    return reply.status(200).send({ status: 'success', data: updated });
  });

  fastify.delete('/:id', docs('Delete a category'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid category ID');
    const before = await fastify.di.adminCategoryService.getById(params.id);
    await fastify.di.adminCategoryService.delete(params.id);
    await logActivity(request, {
      action: 'categories.delete',
      targetId: params.id,
      target: before.name,
    });
    return reply
      .status(200)
      .send({ status: 'success', data: { id: params.id, deleted: true } });
  });
};

export default adminCategoriesController;
