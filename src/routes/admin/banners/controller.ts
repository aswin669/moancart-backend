import type { FastifyPluginAsync } from 'fastify';

import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { createBannerBodySchema, updateBannerBodySchema } from './dto';

const LOGGED_FIELDS = [
  'eyebrow',
  'title',
  'subtitle',
  'ctaLabel',
  'ctaLink',
  'image',
  'isActive',
  'sortOrder',
] as const;

const docs = (summary: string) => ({
  schema: { tags: ['Admin Banners'], security: [{ bearerAuth: [] }], summary },
});

const adminBannersController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('marketing'));

  fastify.get('/', docs('Every banner, hidden ones included'), async (_request, reply) => {
    const items = await fastify.di.adminBannerService.list();
    return reply.status(200).send({ status: 'success', data: items });
  });

  fastify.post('/', docs('Add a banner'), async (request, reply) => {
    const body = parseOrThrow(
      createBannerBodySchema,
      request.body,
      'Please check the banner details',
    );
    const created = await fastify.di.adminBannerService.create(body);
    await logActivity(request, {
      action: 'banners.create',
      targetId: created.id,
      target: created.title,
    });
    return reply.status(201).send({ status: 'success', data: created });
  });

  fastify.patch('/:id', docs('Change a banner'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid banner ID');
    const body = parseOrThrow(
      updateBannerBodySchema,
      request.body,
      'Please check the banner details',
    );
    const before = await fastify.di.adminBannerService.getById(params.id);
    const updated = await fastify.di.adminBannerService.update(params.id, body);
    const changes = changesBetween(before, updated, LOGGED_FIELDS);
    if (changes.length) {
      await logActivity(request, {
        action: 'banners.update',
        targetId: updated.id,
        target: updated.title,
        changes,
      });
    }
    return reply.status(200).send({ status: 'success', data: updated });
  });

  fastify.delete('/:id', docs('Delete a banner'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid banner ID');
    const before = await fastify.di.adminBannerService.getById(params.id);
    await fastify.di.adminBannerService.delete(params.id);
    await logActivity(request, {
      action: 'banners.delete',
      targetId: params.id,
      target: before.title,
    });
    return reply
      .status(200)
      .send({ status: 'success', data: { id: params.id, deleted: true } });
  });
};

export default adminBannersController;
