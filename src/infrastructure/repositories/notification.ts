import type { INotificationRepository } from '../../domain/repositories/INotificationRepository';
import type { NotificationEntity } from '../../domain/types/account';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

const FIELDS = { id: true, title: true, body: true, link: true, createdAt: true };

export class NotificationRepository implements INotificationRepository {
  async findFor(userId: string | null): Promise<NotificationEntity[]> {
    return prisma.notification.findMany({
      where: { OR: [{ userId: null }, ...(userId ? [{ userId }] : [])] },
      select: FIELDS,
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async findStoreWide(): Promise<NotificationEntity[]> {
    return prisma.notification.findMany({
      where: { userId: null },
      select: FIELDS,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createStoreWide(data: {
    title: string;
    body: string;
    link: string | null;
  }): Promise<NotificationEntity> {
    return prisma.notification.create({ data, select: FIELDS });
  }

  async deleteStoreWide(id: string): Promise<NotificationEntity | null> {
    const message = await prisma.notification.findFirst({
      where: { id, userId: null },
      select: FIELDS,
    });
    const { count } = await prisma.notification.deleteMany({ where: { id, userId: null } });
    return count === 1 ? message : null;
  }

  async create(
    data: { userId: string; title: string; body: string; link?: string },
    tx?: PrismaTransactionClient,
  ): Promise<void> {
    await (tx ?? prisma).notification.create({ data });
  }
}
