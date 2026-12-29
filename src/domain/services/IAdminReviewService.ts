import type { AdminReviewFilter } from '../repositories/IReviewRepository';
import type { Page } from '../types/admin';
import type { AdminReviewEntity } from '../types/review';

export interface IAdminReviewService {
  list(
    input: AdminReviewFilter & { page: number; limit: number },
  ): Promise<Page<AdminReviewEntity>>;
  setHidden(id: string, isHidden: boolean): Promise<AdminReviewEntity>;
}
