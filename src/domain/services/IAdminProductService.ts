import type { AdminProductFilter, ProductData } from '../repositories/IAdminCatalogRepository';
import type { AdminProductEntity, Page } from '../types/admin';
import type { ProductSizeEntity } from '../types/catalog';

export type CreateProductInput = Omit<ProductData, 'sku' | 'video' | 'stock'> & {
  /** Needed for a product without sizes. */
  stock?: number;
  sku?: string;
  video?: string | null;
};
export type UpdateProductInput = Partial<ProductData> & {
  expectedStock?: number;
  expectedSizes?: ProductSizeEntity[];
};

export interface IAdminProductService {
  list(
    input: AdminProductFilter & { page: number; limit: number },
  ): Promise<Page<AdminProductEntity>>;
  getById(id: string): Promise<AdminProductEntity>;
  create(input: CreateProductInput): Promise<AdminProductEntity>;
  update(id: string, input: UpdateProductInput): Promise<AdminProductEntity>;
  delete(id: string): Promise<void>;
}
