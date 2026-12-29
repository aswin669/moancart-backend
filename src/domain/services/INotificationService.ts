import type { NotificationEntity } from '../types/account';

export interface INotificationService {
  list(userId: string | null): Promise<NotificationEntity[]>;
}
