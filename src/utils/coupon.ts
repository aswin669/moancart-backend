import type { CouponEntity } from '../domain/types/coupon';
import { formatMoney, storeCurrency } from './money';
import { roundMoney } from './pricing';

export const INVALID_COUPON = 'This code is not valid';

export function couponDiscount(
  coupon: Pick<CouponEntity, 'type' | 'value' | 'maxDiscount'>,
  subtotal: number,
): number {
  let off = coupon.value;
  if (coupon.type === 'PERCENT') {
    off = roundMoney((subtotal * coupon.value) / 100);
    // Whole rupees: nobody pays paise in cash.
    if (storeCurrency() === 'INR') off = Math.round(off);
    if (coupon.maxDiscount !== null) off = Math.min(off, coupon.maxDiscount);
  }
  return Math.min(off, subtotal);
}

/** Why the coupon cannot be used, in words for the customer. */
export function couponProblem(
  coupon: CouponEntity,
  cart: { subtotal: number; used: number; usedByCustomer: number },
  now = new Date(),
): string | null {
  if (!coupon.isActive || (coupon.startsAt && coupon.startsAt > now)) return INVALID_COUPON;
  if (coupon.expiresAt && coupon.expiresAt < now) return 'This code has expired';
  if (coupon.usageLimit !== null && cart.used >= coupon.usageLimit) {
    return 'This code has been used up';
  }
  if (coupon.perCustomerLimit !== null && cart.usedByCustomer >= coupon.perCustomerLimit) {
    return 'You have already used this code';
  }
  if (cart.subtotal < coupon.minSubtotal) {
    const missing = roundMoney(coupon.minSubtotal - cart.subtotal);
    return `Add items for ${formatMoney(missing)} more to use this code`;
  }
  return null;
}
