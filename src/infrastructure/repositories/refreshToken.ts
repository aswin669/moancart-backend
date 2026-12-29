import type {
  CreateRefreshTokenData,
  IRefreshTokenRepository,
  RefreshTokenEntity,
} from '../../domain/repositories/IRefreshTokenRepository';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

export class RefreshTokenRepository implements IRefreshTokenRepository {
  async create(
    data: CreateRefreshTokenData,
    tx?: PrismaTransactionClient,
  ): Promise<void> {
    await (tx ?? prisma).refreshToken.create({ data });
  }

  async findByHash(tokenHash: string): Promise<RefreshTokenEntity | null> {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, revokedAt: true },
    });
  }

  async revoke(id: string, tx?: PrismaTransactionClient): Promise<boolean> {
    const { count } = await (tx ?? prisma).refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count === 1;
  }

  async revokeAll(userId: string, tx: PrismaTransactionClient): Promise<void> {
    await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
