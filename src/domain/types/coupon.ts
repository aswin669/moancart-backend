export type CouponType = 'PERCENT' | 'FIXED';

export interface CouponEntity {
  id: string;
  code: string;
  type: CouponType;
  /** Percent off, or an amount of money. */
  value: number;
  /** The most a percentage may take off. */
  maxDiscount: number | null;
  minSubtotal: number;
  startsAt: Date | null;
  expiresAt: Date | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  isActive: boolean;
}

export interface AdminCouponEntity extends CouponEntity {
  /** Orders placed with it, cancelled ones left out. */
  usedCount: number;
  createdAt: Date;
}
