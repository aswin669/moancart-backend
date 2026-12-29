import type {
  CouponData,
  ICouponRepository,
} from '../../../domain/repositories/ICouponRepository';
import type { IAdminCouponService } from '../../../domain/services/IAdminCouponService';
import type { AdminCouponEntity } from '../../../domain/types/coupon';
import { BadRequestError, ConflictError, NotFoundError } from '../../../utils/errors';

function rethrow(err: { code?: string }): never {
  if (err.code === 'P2002') throw new ConflictError('There is already a coupon with this code');
  if (err.code === 'P2025') throw new NotFoundError('Coupon not found');
  throw err;
}

export class AdminCouponService implements IAdminCouponService {
  constructor(private readonly couponRepo: ICouponRepository) {}

  async list(): Promise<AdminCouponEntity[]> {
    return this.couponRepo.findMany();
  }

  async getById(id: string): Promise<AdminCouponEntity> {
    const coupon = await this.couponRepo.findById(id);
    if (!coupon) throw new NotFoundError('Coupon not found');
    return coupon;
  }

  async create(input: CouponData): Promise<AdminCouponEntity> {
    this.assertSensible(input);
    return this.couponRepo.create(input).catch(rethrow);
  }

  async update(id: string, input: Partial<CouponData>): Promise<AdminCouponEntity> {
    this.assertSensible({ ...(await this.getById(id)), ...input });
    return this.couponRepo.update(id, input).catch(rethrow);
  }

  async delete(id: string): Promise<void> {
    await this.getById(id);
    await this.couponRepo.delete(id);
  }

  private assertSensible(
    coupon: Pick<CouponData, 'type' | 'value' | 'startsAt' | 'expiresAt'>,
  ): void {
    if (coupon.type === 'PERCENT' && coupon.value > 100) {
      throw new BadRequestError('A percentage can be at most 100');
    }
    if (coupon.startsAt && coupon.expiresAt && coupon.expiresAt <= coupon.startsAt) {
      throw new BadRequestError('The last day must be after the first');
    }
  }
}
