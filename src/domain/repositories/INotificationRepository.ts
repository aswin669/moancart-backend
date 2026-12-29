import type { PrismaTransactionClient } from '../../utils/transaction';
import type { NotificationEntity } from '../types/account';

export interface INotificationRepository {
  /** Store-wide messages, plus the customer's own when signed in. */
  findFor(userId: string | null): Promise<NotificationEntity[]>;
  /** Store-wide messages only, newest first. */
  findStoreWide(): Promise<NotificationEntity[]>;
  createStoreWide(data: {
    title: string;
    body: string;
    link: string | null;
  }): Promise<NotificationEntity>;
  /** The deleted message, or null when there is no such store-wide message. */
  deleteStoreWide(id: string): Promise<NotificationEntity | null>;
  create(
    data: { userId: string; title: string; body: string; link?: string },
    tx?: PrismaTransactionClient,
  ): Promise<void>;
}
