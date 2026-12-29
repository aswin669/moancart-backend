import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type {
  IReviewRepository,
  ReviewData,
} from '../../../domain/repositories/IReviewRepository';
import type { IReviewService, ReviewPage } from '../../../domain/services/IReviewService';
import type { OwnReviewEntity } from '../../../domain/types/review';
import { ForbiddenError, NotFoundError } from '../../../utils/errors';

const PER_PAGE = 5;

export class ReviewService implements IReviewService {
  constructor(
    private readonly reviewRepo: IReviewRepository,
    private readonly productRepo: IProductRepository,
  ) {}

  async list(productId: string, page: number): Promise<ReviewPage> {
    await this.mustBeInShop(productId);
    const [items, summary] = await Promise.all([
      this.reviewRepo.findShown(productId, { skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
      this.reviewRepo.summary(productId),
    ]);
    return {
      items,
      summary,
      page,
      limit: PER_PAGE,
      total: summary.count,
      totalPages: Math.ceil(summary.count / PER_PAGE),
    };
  }

  async mine(
    userId: string,
    productId: string,
  ): Promise<{ canReview: boolean; review: OwnReviewEntity | null }> {
    const [canReview, review] = await Promise.all([
      this.reviewRepo.hasReceived(userId, productId),
      this.reviewRepo.findOwn(userId, productId),
    ]);
    return { canReview, review };
  }

  async save(userId: string, productId: string, input: ReviewData): Promise<OwnReviewEntity> {
    await this.mustBeInShop(productId);
    if (!(await this.reviewRepo.hasReceived(userId, productId))) {
      throw new ForbiddenError('You can review a product once it has been delivered to you');
    }
    return this.reviewRepo.save(userId, productId, input);
  }

  async delete(userId: string, productId: string): Promise<void> {
    await this.reviewRepo.deleteOwn(userId, productId);
  }

  private async mustBeInShop(productId: string): Promise<void> {
    if (!(await this.productRepo.findById(productId))) {
      throw new NotFoundError('This product is no longer available');
    }
  }
}
