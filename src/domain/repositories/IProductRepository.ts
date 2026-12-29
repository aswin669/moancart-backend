import type { PrismaTransactionClient } from '../../utils/transaction';
import type { ProductEntity, ProductSort } from '../types/catalog';

export interface ProductFilter {
  category?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  onSale?: boolean;
  isDeal?: boolean;
  isFeatured?: boolean;
  inStock?: boolean;
  excludeId?: string;
}

/** Storefront reads: only active products in active categories. */
export interface IProductRepository {
  findMany(
    filter: ProductFilter,
    options: { sort?: ProductSort; skip?: number; take: number },
  ): Promise<ProductEntity[]>;
  count(filter: ProductFilter): Promise<number>;
  findById(id: string, tx?: PrismaTransactionClient): Promise<ProductEntity | null>;
  findBySlug(slug: string): Promise<ProductEntity | null>;
  /** Takes stock only if enough is left; false when it is not. */
  takeStock(id: string, qty: number, tx: PrismaTransactionClient): Promise<boolean>;
  returnStock(id: string, qty: number, tx: PrismaTransactionClient): Promise<void>;
}
