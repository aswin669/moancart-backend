import fs from 'fs';
import path from 'path';

import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyInstance } from 'fastify';

import type { IMailService } from './domain/services/IMailService';
import { registerDi } from './infrastructure/di';
import { prisma } from './infrastructure/prisma';
import { rateLimitError } from './middleware/rateLimits';
import adminActivityRoutes from './routes/admin/activity';
import adminAuthRoutes from './routes/admin/auth';
import adminBannersRoutes from './routes/admin/banners';
import adminCategoriesRoutes from './routes/admin/categories';
import adminCouponsRoutes from './routes/admin/coupons';
import adminCustomersRoutes from './routes/admin/customers';
import adminDashboardRoutes from './routes/admin/dashboard';
import adminNotificationsRoutes from './routes/admin/notifications';
import adminOrdersRoutes from './routes/admin/orders';
import adminProductsRoutes from './routes/admin/products';
import adminReportsRoutes from './routes/admin/reports';
import adminReturnsRoutes from './routes/admin/returns';
import adminReviewsRoutes from './routes/admin/reviews';
import adminStoreRoutes from './routes/admin/store';
import adminTeamRoutes from './routes/admin/team';
import adminUploadRoutes from './routes/admin/upload';
import storefrontAuthRoutes from './routes/storefront/auth';
import storefrontCartRoutes from './routes/storefront/cart';
import storefrontCategoryRoutes from './routes/storefront/categories';
import storefrontHomeRoutes from './routes/storefront/home';
import storefrontNotificationRoutes from './routes/storefront/notifications';
import storefrontOrderRoutes from './routes/storefront/orders';
import storefrontProductRoutes from './routes/storefront/products';
import storefrontReviewRoutes from './routes/storefront/reviews';
import storefrontStoreRoutes from './routes/storefront/store';
import storefrontWishlistRoutes from './routes/storefront/wishlist';
import { mailServiceFromEnv } from './services/SmtpMailService';
import { AppError } from './utils/errors';

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && (process.env.NODE_ENV !== 'production' || secret !== 'change-me-in-production')) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Set JWT_SECRET to a long random string');
  }
  return 'dev-jwt-secret';
}

function corsOrigin(): string | string[] {
  const value = process.env.CORS_ORIGIN ?? '*';
  return value === '*' ? value : value.split(',').map((origin) => origin.trim());
}

export async function buildApp(
  options: { mailService?: IMailService | null } = {},
): Promise<FastifyInstance> {
  const fastify = Fastify({
    logger: process.env.NODE_ENV !== 'test',
    trustProxy: process.env.TRUST_PROXY === 'true',
    // The default of 100 rejects products with a long slug.
    routerOptions: { maxParamLength: 500 },
  });

  await fastify.register(helmet, {
    // JSON API; the pages that use it live on another origin.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // The API docs page (/docs) needs its inline styles.
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        frameAncestors: ["'none'"],
      },
    },
  });

  await fastify.register(cors, {
    origin: corsOrigin(),
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
    // Browsers repeat the preflight before every cart or account call without this.
    maxAge: 7200,
  });

  await fastify.register(swagger, {
    openapi: {
      info: {
        title: 'MoanCart Backend API',
        description: 'Catalogue, cart, wishlist, orders and customer accounts',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
  });
  await fastify.register(swaggerUi, { routePrefix: '/docs' });

  await fastify.register(jwt, { secret: jwtSecret() });

  // Opt-in per route (config.rateLimit). Under test every request comes from
  // one IP, so limits apply only to requests with `x-test-rate-limit: on`.
  await fastify.register(rateLimit, {
    global: false,
    errorResponseBuilder: rateLimitError,
    ...(process.env.NODE_ENV === 'test'
      ? {
          allowList: (req: { headers: Record<string, unknown> }) =>
            req.headers['x-test-rate-limit'] !== 'on',
        }
      : {}),
  });

  await fastify.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  });

  const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  await fastify.register(fastifyStatic, {
    root: uploadDir,
    prefix: '/uploads/',
    decorateReply: false,
    // Every upload gets a new random name, so a name never changes its picture.
    immutable: true,
    maxAge: '365d',
  });

  registerDi(fastify, {
    uploadDir,
    mailService:
      options.mailService === undefined ? mailServiceFromEnv() : options.mailService,
  });

  fastify.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({
      status: 'error',
      code: 'NOT_FOUND',
      message: 'Route not found',
    }),
  );

  fastify.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        status: 'error',
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      });
    }

    const fastifyErr = error as { statusCode?: number; message?: string; code?: string };
    if (fastifyErr.code === 'FST_REQ_FILE_TOO_LARGE') {
      return reply.status(413).send({
        status: 'error',
        code: 'FILE_TOO_LARGE',
        message: 'This file is too large. Pictures can be up to 5 MB, videos up to 50 MB.',
      });
    }
    if (fastifyErr.statusCode && fastifyErr.statusCode < 500) {
      return reply.status(fastifyErr.statusCode).send({
        status: 'error',
        code: 'REQUEST_ERROR',
        message: fastifyErr.message ?? 'Request error',
      });
    }

    fastify.log.error(error);
    return reply.status(500).send({
      status: 'error',
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    });
  });

  fastify.get('/health', async () => ({ status: 'ok' }));

  await fastify.register(storefrontAuthRoutes, { prefix: '/api/auth' });
  await fastify.register(storefrontHomeRoutes, { prefix: '/api/home' });
  await fastify.register(storefrontCategoryRoutes, { prefix: '/api/categories' });
  await fastify.register(storefrontProductRoutes, { prefix: '/api/products' });
  await fastify.register(storefrontReviewRoutes, { prefix: '/api/reviews' });
  await fastify.register(storefrontCartRoutes, { prefix: '/api/cart' });
  await fastify.register(storefrontWishlistRoutes, { prefix: '/api/wishlist' });
  await fastify.register(storefrontOrderRoutes, { prefix: '/api/orders' });
  await fastify.register(storefrontNotificationRoutes, { prefix: '/api/notifications' });
  await fastify.register(storefrontStoreRoutes, { prefix: '/api/store' });

  await fastify.register(adminActivityRoutes, { prefix: '/api/admin/activity' });
  await fastify.register(adminTeamRoutes, { prefix: '/api/admin/team' });
  await fastify.register(adminAuthRoutes, { prefix: '/api/admin/auth' });
  await fastify.register(adminBannersRoutes, { prefix: '/api/admin/banners' });
  await fastify.register(adminCategoriesRoutes, { prefix: '/api/admin/categories' });
  await fastify.register(adminCouponsRoutes, { prefix: '/api/admin/coupons' });
  await fastify.register(adminCustomersRoutes, { prefix: '/api/admin/customers' });
  await fastify.register(adminDashboardRoutes, { prefix: '/api/admin/dashboard' });
  await fastify.register(adminNotificationsRoutes, { prefix: '/api/admin/notifications' });
  await fastify.register(adminOrdersRoutes, { prefix: '/api/admin/orders' });
  await fastify.register(adminProductsRoutes, { prefix: '/api/admin/products' });
  await fastify.register(adminReportsRoutes, { prefix: '/api/admin/reports' });
  await fastify.register(adminReturnsRoutes, { prefix: '/api/admin/returns' });
  await fastify.register(adminStoreRoutes, { prefix: '/api/admin/store' });
  await fastify.register(adminReviewsRoutes, { prefix: '/api/admin/reviews' });
  await fastify.register(adminUploadRoutes, { prefix: '/api/admin/upload' });

  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
  });

  return fastify;
}
