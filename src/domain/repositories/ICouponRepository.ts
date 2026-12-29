import type { AdminCouponEntity, CouponEntity } from '../types/coupon';

export type CouponData = Omit<CouponEntity, 'id'>;

export interface ICouponRepository {
  findMany(): Promise<AdminCouponEntity[]>;
  findById(id: string): Promise<AdminCouponEntity | null>;
  findByCode(code: string): Promise<CouponEntity | null>;
  create(data: CouponData): Promise<AdminCouponEntity>;
  update(id: string, data: Partial<CouponData>): Promise<AdminCouponEntity>;
  /** Orders keep the code and the discount. */
  delete(id: string): Promise<void>;
}
