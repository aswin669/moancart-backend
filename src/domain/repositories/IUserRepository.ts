import type { PrismaTransactionClient } from '../../utils/transaction';
import type { UserEntity } from '../types/account';

export interface CreateUserData {
  email: string;
  name: string;
  phone?: string | null;
  passwordHash: string;
}

export interface IUserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  create(data: CreateUserData, tx?: PrismaTransactionClient): Promise<UserEntity>;
  updatePassword(
    id: string,
    passwordHash: string,
    tx: PrismaTransactionClient,
  ): Promise<UserEntity>;
  update(
    id: string,
    data: { name?: string; phone?: string | null },
  ): Promise<UserEntity>;
}
