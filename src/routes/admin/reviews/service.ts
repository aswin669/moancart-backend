import type {
  AdminReviewFilter,
  IReviewRepository,
} from '../../../domain/repositories/IReviewRepository';
import type { IAdminReviewService } from '../../../domain/services/IAdminReviewService';
import type { Page } from '../../../domain/types/admin';
import type { AdminReviewEntity } from '../../../domain/types/review';
import { NotFoundError } from '../../../utils/errors';

export class AdminReviewService implements IAdminReviewService {
  constructor(private readonly reviewRepo: IReviewRepository) {}

  async list(
    input: AdminReviewFilter & { page: number; limit: number },
  ): Promise<Page<AdminReviewEntity>> {
    const { page, limit, ...filter } = input;
    const [items, total] = await Promise.all([
      this.reviewRepo.findForAdmin(filter, { skip: (page - 1) * limit, take: limit }),
      this.reviewRepo.countForAdmin(filter),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async setHidden(id: string, isHidden: boolean): Promise<AdminReviewEntity> {
    const review = await this.reviewRepo.setHidden(id, isHidden);
    if (!review) throw new NotFoundError('Review not found');
    return review;
  }
}
