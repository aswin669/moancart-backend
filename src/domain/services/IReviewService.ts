import type { ReviewData } from '../repositories/IReviewRepository';
import type { OwnReviewEntity, ReviewEntity, ReviewSummary } from '../types/review';

export interface ReviewPage {
  items: ReviewEntity[];
  summary: ReviewSummary;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IReviewService {
  list(productId: string, page: number): Promise<ReviewPage>;
  /** The customer's own review, and whether they may write one. */
  mine(
    userId: string,
    productId: string,
  ): Promise<{ canReview: boolean; review: OwnReviewEntity | null }>;
  /** Writes the customer's review, or changes the one they wrote before. */
  save(userId: string, productId: string, input: ReviewData): Promise<OwnReviewEntity>;
  delete(userId: string, productId: string): Promise<void>;
}
