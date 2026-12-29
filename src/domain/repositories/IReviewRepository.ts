import type {
  AdminReviewEntity,
  OwnReviewEntity,
  ReviewEntity,
  ReviewSummary,
} from '../types/review';

export interface ReviewData {
  rating: number;
  comment: string | null;
}

export interface AdminReviewFilter {
  search?: string;
  rating?: number;
  isHidden?: boolean;
}

/** Every change also brings the product's own rating up to date. */
export interface IReviewRepository {
  findShown(
    productId: string,
    options: { skip: number; take: number },
  ): Promise<ReviewEntity[]>;
  summary(productId: string): Promise<ReviewSummary>;
  findOwn(userId: string, productId: string): Promise<OwnReviewEntity | null>;
  /** Whether an order with this product was delivered to the customer. */
  hasReceived(userId: string, productId: string): Promise<boolean>;
  save(userId: string, productId: string, data: ReviewData): Promise<OwnReviewEntity>;
  deleteOwn(userId: string, productId: string): Promise<void>;

  findForAdmin(
    filter: AdminReviewFilter,
    options: { skip: number; take: number },
  ): Promise<AdminReviewEntity[]>;
  countForAdmin(filter: AdminReviewFilter): Promise<number>;
  /** Null when there is no such review. */
  setHidden(id: string, isHidden: boolean): Promise<AdminReviewEntity | null>;
}
