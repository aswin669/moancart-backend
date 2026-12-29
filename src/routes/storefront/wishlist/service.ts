import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type { IWishlistRepository } from '../../../domain/repositories/IWishlistRepository';
import type { IWishlistService } from '../../../domain/services/IWishlistService';
import type { ProductEntity } from '../../../domain/types/catalog';
import { NotFoundError } from '../../../utils/errors';

export class WishlistService implements IWishlistService {
  constructor(
    private readonly wishlistRepo: IWishlistRepository,
    private readonly productRepo: IProductRepository,
  ) {}

  async list(userId: string): Promise<ProductEntity[]> {
    return this.wishlistRepo.findProducts(userId);
  }

  async toggle(
    userId: string,
    productId: string,
  ): Promise<{ productId: string; wishlisted: boolean }> {
    if (await this.wishlistRepo.remove(userId, productId)) {
      return { productId, wishlisted: false };
    }
    if (!(await this.productRepo.findById(productId))) {
      throw new NotFoundError('This product is no longer available');
    }
    await this.wishlistRepo.add(userId, [productId]);
    return { productId, wishlisted: true };
  }
}
