import type { ProductEntity } from '../types/catalog';

export interface IWishlistService {
  list(userId: string): Promise<ProductEntity[]>;
  toggle(
    userId: string,
    productId: string,
  ): Promise<{ productId: string; wishlisted: boolean }>;
}
