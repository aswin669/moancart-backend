import type { FastifyPluginAsync } from 'fastify';

import { currentUserId, requireAuth } from '../../../middleware/auth';
import {
  LIMITS,
  LOGIN_PER_ACCOUNT,
  RESET_EMAIL_PER_ACCOUNT,
} from '../../../middleware/rateLimits';
import { TooManyRequestsError } from '../../../utils/errors';
import { parseOrThrow } from '../../../utils/validation';
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  refreshTokenBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
  updateProfileBodySchema,
} from './dto';

const storefrontAuthController: FastifyPluginAsync = async (fastify) => {
  const loginLimiter = fastify.createRateLimit(LOGIN_PER_ACCOUNT);
  const resetLimiter = fastify.createRateLimit(RESET_EMAIL_PER_ACCOUNT);

  fastify.post(
    '/register',
    {
      config: LIMITS.register,
      schema: { tags: ['Storefront Auth'], summary: 'Register a customer account' },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        registerBodySchema,
        request.body,
        'Enter your name, a valid email and a password',
      );
      const result = await fastify.di.customerAuthService.register(body);
      return reply.status(201).send({ status: 'success', data: result });
    },
  );

  fastify.post(
    '/login',
    {
      config: LIMITS.login,
      schema: { tags: ['Storefront Auth'], summary: 'Sign in' },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        loginBodySchema,
        request.body,
        'Enter your email and password',
      );
      const allowance = await loginLimiter(request);
      if (!allowance.isAllowed && allowance.isExceeded) {
        throw new TooManyRequestsError('Too many attempts. Please try again later.');
      }
      const result = await fastify.di.customerAuthService.login(body.email, body.password);
      return reply.status(200).send({ status: 'success', data: result });
    },
  );

  fastify.post(
    '/refresh',
    {
      config: LIMITS.refresh,
      schema: {
        tags: ['Storefront Auth'],
        summary: 'Exchange a refresh token for a new access + refresh token pair',
      },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        refreshTokenBodySchema,
        request.body,
        'Refresh token is required',
      );
      const result = await fastify.di.customerAuthService.refresh(body.refreshToken);
      return reply.status(200).send({ status: 'success', data: result });
    },
  );

  fastify.post(
    '/logout',
    {
      schema: {
        tags: ['Storefront Auth'],
        summary: 'Revoke a refresh token (sign out)',
      },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        refreshTokenBodySchema,
        request.body,
        'Refresh token is required',
      );
      const result = await fastify.di.customerAuthService.logout(body.refreshToken);
      return reply.status(200).send({ status: 'success', data: result });
    },
  );

  fastify.post(
    '/forgot-password',
    {
      config: LIMITS.passwordReset,
      schema: { tags: ['Storefront Auth'], summary: 'Email a link for a new password' },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        forgotPasswordBodySchema,
        request.body,
        'Enter a valid email address',
      );
      const allowance = await resetLimiter(request);
      if (!allowance.isAllowed && allowance.isExceeded) {
        throw new TooManyRequestsError('Too many attempts. Please try again later.');
      }
      await fastify.di.customerAuthService.requestPasswordReset(body.email);
      // The same answer either way: a stranger must not learn who has an account.
      return reply.status(200).send({ status: 'success', data: { requested: true } });
    },
  );

  fastify.post(
    '/reset-password',
    {
      config: LIMITS.passwordReset,
      schema: { tags: ['Storefront Auth'], summary: 'Set a new password with that link' },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        resetPasswordBodySchema,
        request.body,
        'Please check your details',
      );
      await fastify.di.customerAuthService.resetPassword(body.token, body.password);
      return reply.status(200).send({ status: 'success', data: { reset: true } });
    },
  );

  fastify.get(
    '/me',
    {
      preHandler: [requireAuth],
      schema: {
        tags: ['Storefront Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'The signed-in customer',
      },
    },
    async (request, reply) => {
      const user = await fastify.di.customerAuthService.getProfile(currentUserId(request));
      return reply.status(200).send({ status: 'success', data: user });
    },
  );

  fastify.patch(
    '/me',
    {
      preHandler: [requireAuth],
      schema: {
        tags: ['Storefront Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Change name or phone',
      },
    },
    async (request, reply) => {
      const body = parseOrThrow(
        updateProfileBodySchema,
        request.body,
        'Please check your details',
      );
      const user = await fastify.di.customerAuthService.updateProfile(
        currentUserId(request),
        body,
      );
      return reply.status(200).send({ status: 'success', data: user });
    },
  );
};

export default storefrontAuthController;
