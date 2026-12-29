import type { ProductSizeEntity } from '../domain/types/catalog';

/** At or below this many left, staff are warned. */
export const LOW_STOCK = 5;

/** What can be sold in this size, or of a product without sizes. */
export function stockFor(
  product: { stock: number; sizes: ProductSizeEntity[] },
  size: string | null,
): number {
  if (size !== null) return product.sizes.find((s) => s.name === size)?.stock ?? 0;
  // Sizes were added after this went into the cart.
  return product.sizes.length > 0 ? 0 : product.stock;
}

export function totalStock(sizes: ProductSizeEntity[]): number {
  return sizes.reduce((sum, size) => sum + size.stock, 0);
}
