import type { INotificationRepository } from '../../../domain/repositories/INotificationRepository';
import type { INotificationService } from '../../../domain/services/INotificationService';
import type { NotificationEntity } from '../../../domain/types/account';

export class NotificationService implements INotificationService {
  constructor(private readonly notificationRepo: INotificationRepository) {}

  async list(userId: string | null): Promise<NotificationEntity[]> {
    return this.notificationRepo.findFor(userId);
  }
}
