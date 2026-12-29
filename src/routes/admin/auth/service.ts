import bcrypt from 'bcryptjs';

import type { IAdminRefreshTokenRepository } from '../../../domain/repositories/IAdminRefreshTokenRepository';
import type { IAdminUserRepository } from '../../../domain/repositories/IAdminUserRepository';
import type { IAdminAuthService } from '../../../domain/services/IAdminAuthService';
import type { TokenPair } from '../../../domain/types/account';
import type { AdminEntity, SafeAdmin } from '../../../domain/types/admin';
import type { JwtPayload } from '../../../middleware/auth';
import { ROLE_PERMISSIONS } from '../../../utils/permissions';
import { BadRequestError, UnauthorizedError } from '../../../utils/errors';
import { generateRefreshToken, hashRefreshToken } from '../../../utils/refreshToken';
import {
  type PrismaTransactionClient,
  runTransaction,
} from '../../../utils/transaction';

const SESSION_ENDED = 'Your session has ended. Please sign in again.';

/** Compared against when no account exists, so both cases take equally long. */
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);

export class AdminAuthService implements IAdminAuthService {
  constructor(
    private readonly adminUserRepo: IAdminUserRepository,
    private readonly refreshTokenRepo: IAdminRefreshTokenRepository,
    private readonly signJwt: (payload: JwtPayload) => string,
  ) {}

  async login(email: string, password: string): Promise<TokenPair & { user: SafeAdmin }> {
    const admin = await this.adminUserRepo.findByEmail(email.trim().toLowerCase());
    const matches = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
    if (!admin || !matches || !admin.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }
    return {
      ...(await this.issueTokens(admin)),
      user: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        permissions: ROLE_PERMISSIONS[admin.role],
      },
    };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const stored = await this.refreshTokenRepo.findByHash(hashRefreshToken(refreshToken));
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedError(SESSION_ENDED);
    }
    const admin = await this.adminUserRepo.findById(stored.adminUserId);
    if (!admin?.isActive) throw new UnauthorizedError(SESSION_ENDED);

    return runTransaction(async (tx) => {
      if (!(await this.refreshTokenRepo.revoke(stored.id, tx))) {
        throw new UnauthorizedError(SESSION_ENDED);
      }
      return this.issueTokens(admin, tx);
    });
  }

  async logout(refreshToken: string): Promise<{ loggedOut: true }> {
    const stored = await this.refreshTokenRepo.findByHash(hashRefreshToken(refreshToken));
    if (stored) await this.refreshTokenRepo.revoke(stored.id);
    return { loggedOut: true };
  }

  async changePassword(
    adminId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<TokenPair> {
    const admin = await this.adminUserRepo.findById(adminId);
    if (!admin) throw new UnauthorizedError(SESSION_ENDED);
    if (!(await bcrypt.compare(currentPassword, admin.passwordHash))) {
      throw new BadRequestError('Your current password is not correct');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    return runTransaction(async (tx) => {
      await this.adminUserRepo.updatePassword(adminId, passwordHash, tx);
      await this.refreshTokenRepo.revokeAll(adminId, tx);
      return this.issueTokens(admin, tx);
    });
  }

  private async issueTokens(
    admin: AdminEntity,
    tx?: PrismaTransactionClient,
  ): Promise<TokenPair> {
    const { rawToken, tokenHash, expiresAt } = generateRefreshToken();
    await this.refreshTokenRepo.create({ tokenHash, adminUserId: admin.id, expiresAt }, tx);
    return {
      accessToken: this.signJwt({ sub: admin.id, email: admin.email, type: 'ADMIN' }),
      refreshToken: rawToken,
    };
  }
}
