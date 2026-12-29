import bcrypt from 'bcryptjs';

import type { IPasswordResetTokenRepository } from '../../../domain/repositories/IPasswordResetTokenRepository';
import type { IRefreshTokenRepository } from '../../../domain/repositories/IRefreshTokenRepository';
import type { IUserRepository } from '../../../domain/repositories/IUserRepository';
import type {
  ICustomerAuthService,
  RegisterCustomerInput,
} from '../../../domain/services/ICustomerAuthService';
import type { ICustomerMailer } from '../../../domain/services/ICustomerMailer';
import type {
  LoginResult,
  SafeUser,
  TokenPair,
  UserEntity,
} from '../../../domain/types/account';
import type { JwtPayload } from '../../../middleware/auth';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../../utils/errors';
import {
  generateRefreshToken,
  hashRefreshToken,
  PASSWORD_RESET_EXPIRY_MS,
} from '../../../utils/refreshToken';
import {
  type PrismaTransactionClient,
  runTransaction,
} from '../../../utils/transaction';

const SESSION_ENDED = 'Your session has ended. Please sign in again.';

/** Compared against when no account exists, so both cases take equally long. */
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);

function toSafeUser(user: UserEntity): SafeUser {
  return { id: user.id, email: user.email, name: user.name, phone: user.phone };
}

export class CustomerAuthService implements ICustomerAuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly refreshTokenRepo: IRefreshTokenRepository,
    private readonly resetTokenRepo: IPasswordResetTokenRepository,
    private readonly mailer: ICustomerMailer,
    private readonly signJwt: (payload: JwtPayload) => string,
  ) {}

  async register(input: RegisterCustomerInput): Promise<LoginResult> {
    const email = input.email.trim().toLowerCase();
    if (await this.userRepo.findByEmail(email)) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    return runTransaction(async (tx) => {
      const user = await this.userRepo.create(
        { email, name: input.name, phone: input.phone ?? null, passwordHash },
        tx,
      );
      return { ...(await this.issueTokens(user, tx)), user: toSafeUser(user) };
    }).catch((err: { code?: string }) => {
      // Two sign-ups with the same email at once.
      if (err.code === 'P2002') {
        throw new ConflictError('An account with this email already exists');
      }
      throw err;
    });
  }

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.userRepo.findByEmail(email.trim().toLowerCase());
    const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !matches) {
      throw new UnauthorizedError('Invalid email or password');
    }
    // Only after the password: a stranger must not learn who is blocked.
    if (user.status === 'BLOCKED') {
      throw new ForbiddenError('This account has been blocked. Please contact support.');
    }
    return { ...(await this.issueTokens(user)), user: toSafeUser(user) };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const stored = await this.refreshTokenRepo.findByHash(hashRefreshToken(refreshToken));
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedError(SESSION_ENDED);
    }
    const user = await this.userRepo.findById(stored.userId);
    if (!user || user.status === 'BLOCKED') {
      throw new UnauthorizedError(SESSION_ENDED);
    }

    return runTransaction(async (tx) => {
      if (!(await this.refreshTokenRepo.revoke(stored.id, tx))) {
        throw new UnauthorizedError(SESSION_ENDED);
      }
      return this.issueTokens(user, tx);
    });
  }

  async logout(refreshToken: string): Promise<{ loggedOut: true }> {
    const stored = await this.refreshTokenRepo.findByHash(hashRefreshToken(refreshToken));
    if (stored) await this.refreshTokenRepo.revoke(stored.id);
    return { loggedOut: true };
  }

  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.userRepo.findByEmail(email.trim().toLowerCase());
    if (!user || user.status === 'BLOCKED') return;
    const { rawToken, tokenHash, expiresAt } = generateRefreshToken(PASSWORD_RESET_EXPIRY_MS);
    await this.resetTokenRepo.replace({ tokenHash, userId: user.id, expiresAt });
    this.mailer.passwordReset(user, rawToken);
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const passwordHash = await bcrypt.hash(password, 10);
    await runTransaction(async (tx) => {
      const userId = await this.resetTokenRepo.consume(hashRefreshToken(token), tx);
      if (!userId) {
        throw new BadRequestError('This link has expired or was already used. Ask for a new one.');
      }
      await this.userRepo.updatePassword(userId, passwordHash, tx);
      await this.refreshTokenRepo.revokeAll(userId, tx);
    });
  }

  async getProfile(userId: string): Promise<SafeUser> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new NotFoundError('Account not found');
    return toSafeUser(user);
  }

  async updateProfile(
    userId: string,
    input: { name?: string; phone?: string | null },
  ): Promise<SafeUser> {
    return toSafeUser(await this.userRepo.update(userId, input));
  }

  private async issueTokens(
    user: UserEntity,
    tx?: PrismaTransactionClient,
  ): Promise<TokenPair> {
    const { rawToken, tokenHash, expiresAt } = generateRefreshToken();
    await this.refreshTokenRepo.create({ tokenHash, userId: user.id, expiresAt }, tx);
    return {
      accessToken: this.signJwt({ sub: user.id, email: user.email, type: 'USER' }),
      refreshToken: rawToken,
    };
  }
}
