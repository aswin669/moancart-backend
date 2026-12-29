import type { FastifyPluginAsync } from 'fastify';

import type { SafeAdmin } from '../../../domain/types/admin';
import { logActivity } from '../../../middleware/activity';
import { requireArea } from '../../../middleware/auth';
import { changesBetween } from '../../../utils/changes';
import { idParamSchema, parseOrThrow } from '../../../utils/validation';
import { createMemberBodySchema, updateMemberBodySchema } from './dto';

const docs = (summary: string) => ({
  schema: { tags: ['Admin Team'], security: [{ bearerAuth: [] }], summary },
});

const adminTeamController: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', requireArea('team'));

  fastify.get('/', docs('Everyone who can sign in to the admin panel'), async (_request, reply) => {
    const items = await fastify.di.adminTeamService.list();
    return reply.status(200).send({ status: 'success', data: items });
  });

  fastify.post('/', docs('Add someone; the answer holds their password'), async (request, reply) => {
    const body = parseOrThrow(
      createMemberBodySchema,
      request.body,
      'Enter a name, an email and a role',
    );
    const result = await fastify.di.adminTeamService.create(body);
    await logActivity(request, {
      action: 'team.create',
      targetId: result.member.id,
      target: result.member.email,
      changes: [{ field: 'role', from: '', to: result.member.role }],
    });
    return reply.status(201).send({ status: 'success', data: result });
  });

  fastify.patch('/:id', docs('Change a name or role, or switch someone off'), async (request, reply) => {
    const params = parseOrThrow(idParamSchema, request.params, 'Invalid team member ID');
    const body = parseOrThrow(updateMemberBodySchema, request.body, 'Please check the details');
    const { before, after } = await fastify.di.adminTeamService.update(
      (request.admin as SafeAdmin).id,
      params.id,
      body,
    );
    const changes = changesBetween(before, after, ['name', 'role', 'isActive']);
    if (changes.length) {
      await logActivity(request, {
        action: 'team.update',
        targetId: after.id,
        target: after.email,
        changes,
      });
    }
    return reply.status(200).send({ status: 'success', data: after });
  });

  fastify.post(
    '/:id/reset-password',
    docs('New random password; signs them out everywhere'),
    async (request, reply) => {
      const params = parseOrThrow(idParamSchema, request.params, 'Invalid team member ID');
      const result = await fastify.di.adminTeamService.resetPassword(
        (request.admin as SafeAdmin).id,
        params.id,
      );
      await logActivity(request, {
        action: 'team.password',
        targetId: result.member.id,
        target: result.member.email,
      });
      return reply.status(200).send({ status: 'success', data: result });
    },
  );
};

export default adminTeamController;
