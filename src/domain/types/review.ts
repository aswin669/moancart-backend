export interface ReviewEntity {
  id: string;
  rating: number;
  comment: string | null;
  /** First name and an initial: reviews are public. */
  author: string;
  createdAt: Date;
}

export interface OwnReviewEntity {
  rating: number;
  comment: string | null;
  isHidden: boolean;
}

export interface ReviewSummary {
  average: number;
  count: number;
  /** How many gave 1, 2, 3, 4 and 5 stars. */
  stars: number[];
}

export interface AdminReviewEntity {
  id: string;
  rating: number;
  comment: string | null;
  isHidden: boolean;
  createdAt: Date;
  customer: { id: string; name: string; email: string };
  product: { id: string; name: string; slug: string; image: string };
}
