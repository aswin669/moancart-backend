import type { FastifyPluginAsync } from 'fastify';

import type { StoreSettingsEntity } from '../../../domain/types/store';
import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { parseOrThrow } from '../../../utils/validation';
import { storeSettingsBodySchema } from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Admin Store'], security: [{ bearerAuth: [] }], summary },
});

const adminStoreController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('store'));

  fastify.get('/', docs('The store’s details; null until filled in'), async (_request, reply) => {
    const settings = await fastify.di.storeService.get();
    return reply.status(200).send({ status: 'success', data: settings });
  });

  fastify.patch('/', docs('Save the store’s details'), async (request, reply) => {
    const body = parseOrThrow(
      storeSettingsBodySchema,
      request.body,
      'Please check the store details',
    );
    const before = await fastify.di.storeService.get();
    const saved = await fastify.di.storeService.save(body);
    const fields = Object.keys(saved) as Array<keyof StoreSettingsEntity>;
    const changes = changesBetween<Partial<StoreSettingsEntity>>(before ?? {}, saved, fields);
    if (changes.length) {
      await logActivity(request, { action: 'store.update', target: saved.businessName, changes });
    }
    return reply.status(200).send({ status: 'success', data: saved });
  });
};

export default adminStoreController;
