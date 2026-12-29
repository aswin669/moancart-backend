import { Prisma } from '@prisma/client';

import type {
  ActivityFilter,
  CreateActivityData,
  IAdminActivityRepository,
} from '../../domain/repositories/IAdminActivityRepository';
import type { ActivityChange, AdminActivityEntity } from '../../domain/types/admin';
import { prisma } from '../prisma';

function activityWhere(filter: ActivityFilter): Prisma.AdminActivityWhereInput {
  const where: Prisma.AdminActivityWhereInput = {};
  if (filter.adminId) where.adminUserId = filter.adminId;
  if (filter.area) where.action = { startsWith: `${filter.area}.` };
  if (filter.search) where.target = { contains: filter.search, mode: 'insensitive' };
  return where;
}

export class AdminActivityRepository implements IAdminActivityRepository {
  async create(data: CreateActivityData): Promise<void> {
    const { changes, ...rest } = data;
    await prisma.adminActivity.create({
      data: {
        ...rest,
        ...(changes.length
          ? { changes: changes as unknown as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  async find(
    filter: ActivityFilter,
    options: { skip: number; take: number },
  ): Promise<AdminActivityEntity[]> {
    const rows = await prisma.adminActivity.findMany({
      where: activityWhere(filter),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...options,
    });
    return rows.map((row) => ({
      ...row,
      changes: (row.changes ?? []) as unknown as ActivityChange[],
    }));
  }

  async count(filter: ActivityFilter): Promise<number> {
    return prisma.adminActivity.count({ where: activityWhere(filter) });
  }
}
