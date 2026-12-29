import type { PrismaTransactionClient } from '../../utils/transaction';

export interface IPasswordResetTokenRepository {
  /** Replaces any earlier link, so only the newest email works. */
  replace(data: { tokenHash: string; userId: string; expiresAt: Date }): Promise<void>;
  /** Takes the token, once. The customer's id, or null when it is no good. */
  consume(tokenHash: string, tx: PrismaTransactionClient): Promise<string | null>;
}
