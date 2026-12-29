import type { PrismaTransactionClient } from '../../utils/transaction';

export interface AdminRefreshTokenEntity {
  id: string;
  adminUserId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface IAdminRefreshTokenRepository {
  create(
    data: { tokenHash: string; adminUserId: string; expiresAt: Date },
    tx?: PrismaTransactionClient,
  ): Promise<void>;
  findByHash(tokenHash: string): Promise<AdminRefreshTokenEntity | null>;
  /** False when it was already revoked, so a token can be used only once. */
  revoke(id: string, tx?: PrismaTransactionClient): Promise<boolean>;
  revokeAll(adminUserId: string, tx: PrismaTransactionClient): Promise<void>;
}
