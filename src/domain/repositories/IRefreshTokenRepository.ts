import type { PrismaTransactionClient } from '../../utils/transaction';

export interface RefreshTokenEntity {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface CreateRefreshTokenData {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
}

export interface IRefreshTokenRepository {
  create(data: CreateRefreshTokenData, tx?: PrismaTransactionClient): Promise<void>;
  findByHash(tokenHash: string): Promise<RefreshTokenEntity | null>;
  /** False when it was already revoked, so a token can be used only once. */
  revoke(id: string, tx?: PrismaTransactionClient): Promise<boolean>;
  revokeAll(userId: string, tx: PrismaTransactionClient): Promise<void>;
}
