import bcrypt from 'bcryptjs';

import type { IAdminRefreshTokenRepository } from '../../../domain/repositories/IAdminRefreshTokenRepository';
import type { IAdminUserRepository } from '../../../domain/repositories/IAdminUserRepository';
import type { IAdminTeamService } from '../../../domain/services/IAdminTeamService';
import type { AdminRole, TeamMember } from '../../../domain/types/admin';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../utils/errors';
import { generatePassword } from '../../../utils/password';
import { runTransaction } from '../../../utils/transaction';

export class AdminTeamService implements IAdminTeamService {
  constructor(
    private readonly adminUserRepo: IAdminUserRepository,
    private readonly refreshTokenRepo: IAdminRefreshTokenRepository,
  ) {}

  async list(): Promise<TeamMember[]> {
    return this.adminUserRepo.findTeam();
  }

  async create(input: {
    email: string;
    name: string;
    role: AdminRole;
  }): Promise<{ member: TeamMember; password: string }> {
    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 10);
    const member = await this.adminUserRepo
      .create({ ...input, passwordHash })
      .catch((err: { code?: string }) => {
        if (err.code === 'P2002') {
          throw new ConflictError('Someone on the team already has this email');
        }
        throw err;
      });
    return { member, password };
  }

  async update(
    actorId: string,
    id: string,
    input: { name?: string; role?: AdminRole; isActive?: boolean },
  ): Promise<{ before: TeamMember; after: TeamMember }> {
    if (actorId === id && (input.role !== undefined || input.isActive !== undefined)) {
      throw new BadRequestError('You cannot change your own role or switch yourself off');
    }
    return runTransaction(async (tx) => {
      // Two owners removing each other at the same moment would leave none:
      // the second waits here, and is no longer an owner when it goes on.
      const owners = await this.adminUserRepo.lockActiveOwners(tx);
      if (!owners.includes(actorId)) {
        throw new ForbiddenError('Your role does not allow this');
      }
      const before = await this.mustFind(id);
      const after = await this.adminUserRepo.updateMember(id, input, tx);
      if (input.isActive === false) await this.refreshTokenRepo.revokeAll(id, tx);
      return { before, after };
    });
  }

  async resetPassword(
    actorId: string,
    id: string,
  ): Promise<{ member: TeamMember; password: string }> {
    if (actorId === id) {
      throw new BadRequestError('Change your own password on the Password page');
    }
    const member = await this.mustFind(id);
    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 10);
    await runTransaction(async (tx) => {
      await this.adminUserRepo.updatePassword(id, passwordHash, tx);
      await this.refreshTokenRepo.revokeAll(id, tx);
    });
    return { member, password };
  }

  private async mustFind(id: string): Promise<TeamMember> {
    const member = (await this.adminUserRepo.findTeam()).find((m) => m.id === id);
    if (!member) throw new NotFoundError('Team member not found');
    return member;
  }
}
