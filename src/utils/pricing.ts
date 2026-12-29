/** Adds money without floating point dust (0.1 + 0.2). */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Whole percent off, or null when the product is not reduced. */
export function discountPercent(price: number, oldPrice: number | null): number | null {
  if (oldPrice === null || oldPrice <= price) return null;
  return Math.round(((oldPrice - price) / oldPrice) * 100) || null;
}

export function shippingTerms(): { shippingFee: number; freeShippingMin: number } {
  return {
    shippingFee: Number(process.env.SHIPPING_FEE ?? 0),
    freeShippingMin: Number(process.env.FREE_SHIPPING_MIN ?? 0),
  };
}

export function shippingFeeFor(subtotal: number): number {
  const { shippingFee, freeShippingMin } = shippingTerms();
  return subtotal === 0 || subtotal >= freeShippingMin ? 0 : shippingFee;
}
