import type { PrismaTransactionClient } from '../../utils/transaction';
import type { AdminEntity, AdminRole, TeamMember } from '../types/admin';

export interface IAdminUserRepository {
  findById(id: string): Promise<AdminEntity | null>;
  findByEmail(email: string): Promise<AdminEntity | null>;
  findTeam(): Promise<TeamMember[]>;
  create(data: {
    email: string;
    name: string;
    role: AdminRole;
    passwordHash: string;
  }): Promise<TeamMember>;
  updateMember(
    id: string,
    data: { name?: string; role?: AdminRole; isActive?: boolean },
    tx: PrismaTransactionClient,
  ): Promise<TeamMember>;
  /** Their ids. Until `tx` ends nobody else can change these accounts. */
  lockActiveOwners(tx: PrismaTransactionClient): Promise<string[]>;
  updatePassword(
    id: string,
    passwordHash: string,
    tx: PrismaTransactionClient,
  ): Promise<void>;
}
