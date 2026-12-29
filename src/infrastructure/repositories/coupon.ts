import { type Coupon, OrderStatus, Prisma } from '@prisma/client';

import type {
  CouponData,
  ICouponRepository,
} from '../../domain/repositories/ICouponRepository';
import type { AdminCouponEntity, CouponEntity } from '../../domain/types/coupon';
import { prisma } from '../prisma';

const WITH_USES = {
  _count: { select: { orders: { where: { status: { not: OrderStatus.CANCELLED } } } } },
} satisfies Prisma.CouponInclude;

type CouponRow = Prisma.CouponGetPayload<{ include: typeof WITH_USES }>;

export function mapCoupon(row: Coupon): CouponEntity {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value.toNumber(),
    maxDiscount: row.maxDiscount?.toNumber() ?? null,
    minSubtotal: row.minSubtotal.toNumber(),
    startsAt: row.startsAt,
    expiresAt: row.expiresAt,
    usageLimit: row.usageLimit,
    perCustomerLimit: row.perCustomerLimit,
    isActive: row.isActive,
  };
}

function mapAdminCoupon(row: CouponRow): AdminCouponEntity {
  return { ...mapCoupon(row), usedCount: row._count.orders, createdAt: row.createdAt };
}

export class CouponRepository implements ICouponRepository {
  async findMany(): Promise<AdminCouponEntity[]> {
    const rows = await prisma.coupon.findMany({
      include: WITH_USES,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    return rows.map(mapAdminCoupon);
  }

  async findById(id: string): Promise<AdminCouponEntity | null> {
    const row = await prisma.coupon.findUnique({ where: { id }, include: WITH_USES });
    return row ? mapAdminCoupon(row) : null;
  }

  async findByCode(code: string): Promise<CouponEntity | null> {
    const row = await prisma.coupon.findUnique({ where: { code } });
    return row ? mapCoupon(row) : null;
  }

  async create(data: CouponData): Promise<AdminCouponEntity> {
    return mapAdminCoupon(await prisma.coupon.create({ data, include: WITH_USES }));
  }

  async update(id: string, data: Partial<CouponData>): Promise<AdminCouponEntity> {
    return mapAdminCoupon(
      await prisma.coupon.update({ where: { id }, data, include: WITH_USES }),
    );
  }

  async delete(id: string): Promise<void> {
    await prisma.coupon.deleteMany({ where: { id } });
  }
}
