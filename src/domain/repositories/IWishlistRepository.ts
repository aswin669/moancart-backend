import type { ProductEntity } from '../types/catalog';

export interface IWishlistRepository {
  findProducts(userId: string): Promise<ProductEntity[]>;
  add(userId: string, productIds: string[]): Promise<void>;
  /** False when it was not on the wishlist. */
  remove(userId: string, productId: string): Promise<boolean>;
}
