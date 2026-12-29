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
  /** False when not enough is left; the transaction must then be given up. */
  takeStock(
    id: string,
    size: string | null,
    qty: number,
    tx: PrismaTransactionClient,
  ): Promise<boolean>;
  /** Does nothing when the product is no longer sold in this size. */
  returnStock(
    id: string,
    size: string | null,
    qty: number,
    tx: PrismaTransactionClient,
  ): Promise<void>;
}
