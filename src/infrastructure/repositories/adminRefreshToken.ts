import type {
  AdminRefreshTokenEntity,
  IAdminRefreshTokenRepository,
} from '../../domain/repositories/IAdminRefreshTokenRepository';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

export class AdminRefreshTokenRepository implements IAdminRefreshTokenRepository {
  async create(
    data: { tokenHash: string; adminUserId: string; expiresAt: Date },
    tx?: PrismaTransactionClient,
  ): Promise<void> {
    await (tx ?? prisma).adminRefreshToken.create({ data });
  }

  async findByHash(tokenHash: string): Promise<AdminRefreshTokenEntity | null> {
    return prisma.adminRefreshToken.findUnique({
      where: { tokenHash },
      select: { id: true, adminUserId: true, expiresAt: true, revokedAt: true },
    });
  }

  async revoke(id: string, tx?: PrismaTransactionClient): Promise<boolean> {
    const { count } = await (tx ?? prisma).adminRefreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count === 1;
  }

  async revokeAll(adminUserId: string, tx: PrismaTransactionClient): Promise<void> {
    await tx.adminRefreshToken.updateMany({
      where: { adminUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
