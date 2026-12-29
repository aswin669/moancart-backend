import type { IPasswordResetTokenRepository } from '../../domain/repositories/IPasswordResetTokenRepository';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

export class PasswordResetTokenRepository implements IPasswordResetTokenRepository {
  async replace(data: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
  }): Promise<void> {
    const { userId, ...token } = data;
    await prisma.passwordResetToken.upsert({
      where: { userId },
      update: token,
      create: data,
    });
  }

  async consume(tokenHash: string, tx: PrismaTransactionClient): Promise<string | null> {
    const row = await tx.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!row) return null;
    // Of two requests at once, only one deletes the row.
    const { count } = await tx.passwordResetToken.deleteMany({
      where: { tokenHash, expiresAt: { gt: new Date() } },
    });
    return count === 1 ? row.userId : null;
  }
}
