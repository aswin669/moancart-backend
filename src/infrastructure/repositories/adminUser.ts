import type { AdminUser } from '@prisma/client';

import type { IAdminUserRepository } from '../../domain/repositories/IAdminUserRepository';
import type { AdminEntity, AdminRole, TeamMember } from '../../domain/types/admin';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

function mapAdmin(row: AdminUser): AdminEntity {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.passwordHash,
    role: row.role,
    isActive: row.isActive,
  };
}

const MEMBER = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
};

export class AdminUserRepository implements IAdminUserRepository {
  async findById(id: string): Promise<AdminEntity | null> {
    const row = await prisma.adminUser.findUnique({ where: { id } });
    return row ? mapAdmin(row) : null;
  }

  async findByEmail(email: string): Promise<AdminEntity | null> {
    const row = await prisma.adminUser.findUnique({ where: { email } });
    return row ? mapAdmin(row) : null;
  }

  async findTeam(): Promise<TeamMember[]> {
    return prisma.adminUser.findMany({ select: MEMBER, orderBy: { createdAt: 'asc' } });
  }

  async create(data: {
    email: string;
    name: string;
    role: AdminRole;
    passwordHash: string;
  }): Promise<TeamMember> {
    return prisma.adminUser.create({ data, select: MEMBER });
  }

  async updateMember(
    id: string,
    data: { name?: string; role?: AdminRole; isActive?: boolean },
    tx: PrismaTransactionClient,
  ): Promise<TeamMember> {
    return tx.adminUser.update({ where: { id }, data, select: MEMBER });
  }

  async lockActiveOwners(tx: PrismaTransactionClient): Promise<string[]> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM admin_users
      WHERE role = 'OWNER' AND "isActive"
      ORDER BY id
      FOR UPDATE`;
    return rows.map((row) => row.id);
  }

  async updatePassword(
    id: string,
    passwordHash: string,
    tx: PrismaTransactionClient,
  ): Promise<void> {
    await tx.adminUser.update({ where: { id }, data: { passwordHash } });
  }
}
