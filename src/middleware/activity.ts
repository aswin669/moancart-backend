import type { FastifyRequest } from 'fastify';

import type { ActivityChange } from '../domain/types/admin';

/**
 * Notes in the activity log what the signed-in admin has just done. The work is
 * already saved by then, so a failure here goes to the server's log and the
 * admin still gets the normal answer.
 */
export async function logActivity(
  request: FastifyRequest,
  entry: {
    action: string;
    targetId?: string;
    target: string;
    changes?: ActivityChange[];
  },
  admin: { id: string; name: string; email: string } | undefined = request.admin,
): Promise<void> {
  if (!admin) return;
  try {
    await request.server.di.adminActivityRepo.create({
      adminUserId: admin.id,
      adminName: admin.name,
      adminEmail: admin.email,
      action: entry.action,
      targetId: entry.targetId ?? null,
      target: entry.target.slice(0, 200),
      changes: entry.changes ?? [],
      ip: request.ip,
    });
  } catch (err) {
    request.log.error(err, `Activity not logged: ${entry.action} ${entry.target}`);
  }
}
