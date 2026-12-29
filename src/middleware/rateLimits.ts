import type { FastifyRequest } from 'fastify';

import { TooManyRequestsError } from '../utils/errors';

export function rateLimitError(
  _request: FastifyRequest,
  context: { after: string },
): Error {
  return new TooManyRequestsError(
    `Too many requests. Please try again in ${context.after}.`,
  );
}

const limit = (max: number, timeWindow: string) => ({
  rateLimit: { max, timeWindow },
});

/** Per-visitor limits, used as a route's `config`. */
export const LIMITS = {
  login: limit(20, '1 minute'),
  register: limit(20, '1 hour'),
  passwordReset: limit(10, '15 minutes'),
  refresh: limit(120, '1 minute'),
  placeOrder: limit(20, '1 minute'),
  shopping: limit(120, '1 minute'),
  /** Stops guessing codes. */
  coupon: limit(20, '10 minutes'),
  review: limit(20, '10 minutes'),
  returns: limit(20, '10 minutes'),
} as const;

function bodyEmail(request: FastifyRequest): string {
  const email = (request.body as { email?: unknown } | null)?.email;
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

/** Stops guessing one account's password. */
export const LOGIN_PER_ACCOUNT = {
  max: 10,
  timeWindow: '15 minutes',
  keyGenerator: (request: FastifyRequest) => `${request.ip}|${bodyEmail(request)}`,
};

/** Stops filling someone's inbox, from however many addresses. */
export const RESET_EMAIL_PER_ACCOUNT = {
  max: 3,
  timeWindow: '15 minutes',
  keyGenerator: (request: FastifyRequest) => `reset|${bodyEmail(request)}`,
};
