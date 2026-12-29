import type { CouponData } from '../repositories/ICouponRepository';
import type { AdminCouponEntity } from '../types/coupon';

export interface IAdminCouponService {
  list(): Promise<AdminCouponEntity[]>;
  getById(id: string): Promise<AdminCouponEntity>;
  create(input: CouponData): Promise<AdminCouponEntity>;
  update(id: string, input: Partial<CouponData>): Promise<AdminCouponEntity>;
  delete(id: string): Promise<void>;
}
