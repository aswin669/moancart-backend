import type { FastifyPluginAsync } from 'fastify';

import type { SafeAdmin } from '../../../domain/types/admin';
import { logActivity } from '../../../middleware/activity';
import { requireAdmin } from '../../../middleware/auth';
import { LIMITS, LOGIN_PER_ACCOUNT } from '../../../middleware/rateLimits';
import { TooManyRequestsError, UnauthorizedError } from '../../../utils/errors';
import { parseOrThrow } from '../../../utils/validation';
import {
  adminLoginBodySchema,
  adminRefreshBodySchema,
  changePasswordBodySchema,
} from './dto';

const adminAuthController: FastifyPluginAsync = async (fastify) => {
  const loginLimiter = fastify.createRateLimit(LOGIN_PER_ACCOUNT);
  const passwordLimiter = fastify.createRateLimit({
    max: 10,
    timeWindow: '15 minutes',
    keyGenerator: (request) => `password|${request.admin?.id}`,
  });

  fastify.post(
    '/login',
    {
      config: LIMITS.login,
      schema: { tags: ['Admin Auth'], summary: 'Admin sign in' },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        adminLoginBodySchema,
        request.body,
        'Enter your email and password',
      );
      const allowance = await loginLimiter(request);
      if (!allowance.isAllowed && allowance.isExceeded) {
        throw new TooManyRequestsError('Too many attempts. Please try again later.');
      }
      const result = await fastify.di.adminAuthService
        .login(body.email, body.password)
        .catch(async (err: unknown) => {
          if (err instanceof UnauthorizedError) {
            const admin = await fastify.di.adminUserRepo.findByEmail(body.email.toLowerCase());
            // Not waited for: a slower answer would tell that the account exists.
            if (admin) {
              void logActivity(request, { action: 'auth.failed', target: admin.email }, admin);
            }
          }
          throw err;
        });
      await logActivity(
        request,
        { action: 'auth.login', target: result.user.email },
        result.user,
      );
      return reply.status(200).send({ status: 'success', data: result });
    },
  );

  fastify.post(
    '/refresh',
    {
      config: LIMITS.refresh,
      schema: {
        tags: ['Admin Auth'],
        summary: 'Exchange a refresh token for a new access + refresh token pair',
      },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        adminRefreshBodySchema,
        request.body,
        'Refresh token is required',
      );
      const result = await fastify.di.adminAuthService.refresh(body.refreshToken);
      return reply.status(200).send({ status: 'success', data: result });
    },
  );

  fastify.post(
    '/logout',
    { schema: { tags: ['Admin Auth'], summary: 'Revoke a refresh token (sign out)' } },
    async (request, reply) => {
      const body = parseOrThrow(
        adminRefreshBodySchema,
        request.body,
        'Refresh token is required',
      );
      const result = await fastify.di.adminAuthService.logout(body.refreshToken);
      return reply.status(200).send({ status: 'success', data: result });
    },
  );

  fastify.get(
    '/me',
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ['Admin Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'The signed-in admin and what they may do',
      },
    },
    async (request, reply) =>
      reply.status(200).send({ status: 'success', data: request.admin }),
  );

  fastify.post(
    '/change-password',
    {
      preHandler: [requireAdmin],
      schema: {
        tags: ['Admin Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Change the password and sign out other devices',
      },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        changePasswordBodySchema,
        request.body,
        'Please check your details',
      );
      const allowance = await passwordLimiter(request);
      if (!allowance.isAllowed && allowance.isExceeded) {
        throw new TooManyRequestsError('Too many attempts. Please try again later.');
      }
      const result = await fastify.di.adminAuthService.changePassword(
        (request.admin as SafeAdmin).id,
        body.currentPassword,
        body.newPassword,
      );
      await logActivity(request, {
        action: 'auth.password',
        target: (request.admin as SafeAdmin).email,
      });
      return reply.status(200).send({ status: 'success', data: result });
    },
  );
};

export default adminAuthController;
