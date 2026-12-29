import type { IWishlistRepository } from '../../domain/repositories/IWishlistRepository';
import type { ProductEntity } from '../../domain/types/catalog';
import { prisma } from '../prisma';
import { mapProduct, ON_SHELF, WITH_CATEGORY } from './product';

export class WishlistRepository implements IWishlistRepository {
  async findProducts(userId: string): Promise<ProductEntity[]> {
    const rows = await prisma.wishlistItem.findMany({
      where: { userId, product: ON_SHELF },
      include: { product: { include: WITH_CATEGORY } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => mapProduct(row.product));
  }

  async add(userId: string, productIds: string[]): Promise<void> {
    await prisma.wishlistItem.createMany({
      data: productIds.map((productId) => ({ userId, productId })),
      skipDuplicates: true,
    });
  }

  async remove(userId: string, productId: string): Promise<boolean> {
    const { count } = await prisma.wishlistItem.deleteMany({
      where: { userId, productId },
    });
    return count > 0;
  }
}
