import type { User } from '@prisma/client';

import type {
  CreateUserData,
  IUserRepository,
} from '../../domain/repositories/IUserRepository';
import type { UserEntity } from '../../domain/types/account';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

function mapUser(row: User): UserEntity {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone,
    passwordHash: row.passwordHash,
    status: row.status,
  };
}

export class UserRepository implements IUserRepository {
  async findById(id: string): Promise<UserEntity | null> {
    const row = await prisma.user.findUnique({ where: { id } });
    return row ? mapUser(row) : null;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const row = await prisma.user.findUnique({ where: { email } });
    return row ? mapUser(row) : null;
  }

  async create(
    data: CreateUserData,
    tx?: PrismaTransactionClient,
  ): Promise<UserEntity> {
    return mapUser(await (tx ?? prisma).user.create({ data }));
  }

  async updatePassword(
    id: string,
    passwordHash: string,
    tx: PrismaTransactionClient,
  ): Promise<UserEntity> {
    return mapUser(await tx.user.update({ where: { id }, data: { passwordHash } }));
  }

  async update(
    id: string,
    data: { name?: string; phone?: string | null },
  ): Promise<UserEntity> {
    return mapUser(await prisma.user.update({ where: { id }, data }));
  }
}
