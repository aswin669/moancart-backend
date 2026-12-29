import type { FastifyReply, FastifyRequest } from 'fastify';

import type { SafeAdmin } from '../domain/types/admin';
import {
  type Permission,
  type PermissionArea,
  ROLE_PERMISSIONS,
} from '../utils/permissions';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

export interface JwtPayload {
  sub: string;
  email: string;
  type: 'USER' | 'ADMIN';
}

declare module 'fastify' {
  interface FastifyRequest {
    admin?: SafeAdmin;
  }
}

/** A token alone is not enough: the account may have been blocked since. */
async function assertCustomerActive(request: FastifyRequest): Promise<void> {
  const payload = request.user as JwtPayload;
  const user =
    payload.type === 'USER'
      ? await request.server.di.userRepo.findById(payload.sub)
      : null;
  if (!user) {
    throw new UnauthorizedError('Your session has ended. Please sign in again.');
  }
  if (user.status === 'BLOCKED') {
    throw new ForbiddenError('This account has been blocked. Please contact support.');
  }
}

export async function requireAuth(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  try {
    await request.jwtVerify<JwtPayload>();
  } catch {
    throw new UnauthorizedError('Please sign in to continue');
  }
  await assertCustomerActive(request);
}

/** Staff only. Checked against the database, so switching an admin off works at once. */
export async function requireAdmin(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  try {
    await request.jwtVerify<JwtPayload>();
  } catch {
    throw new UnauthorizedError('Please sign in to continue');
  }
  const payload = request.user as JwtPayload;
  if (payload.type !== 'ADMIN') throw new ForbiddenError('Admin access required');

  const admin = await request.server.di.adminUserRepo.findById(payload.sub);
  if (!admin?.isActive) {
    throw new UnauthorizedError('Your session has ended. Please sign in again.');
  }
  request.admin = {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
    permissions: ROLE_PERMISSIONS[admin.role],
  };
}

/** Staff whose role covers this area: looking needs "read", everything else "write". */
export function requireArea(area: PermissionArea) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await requireAdmin(request, reply);
    const looking = request.method === 'GET' || request.method === 'HEAD';
    const needed: Permission = `${area}.${looking ? 'read' : 'write'}`;
    if (!request.admin?.permissions.includes(needed)) {
      throw new ForbiddenError('Your role does not allow this');
    }
  };
}

/** Visitors pass; a token that is present must be valid. */
export async function optionalAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (!request.headers.authorization) return;
  await requireAuth(request, reply);
}

export function currentUserId(request: FastifyRequest): string {
  return (request.user as JwtPayload).sub;
}

export function currentUserIdOrNull(request: FastifyRequest): string | null {
  return (request.user as JwtPayload | undefined)?.sub ?? null;
}
