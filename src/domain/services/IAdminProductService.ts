import type { AdminProductFilter, ProductData } from '../repositories/IAdminCatalogRepository';
import type { AdminProductEntity, Page } from '../types/admin';

export type CreateProductInput = Omit<ProductData, 'sku' | 'video'> & {
  sku?: string;
  video?: string | null;
};
export type UpdateProductInput = Partial<ProductData> & { expectedStock?: number };

export interface IAdminProductService {
  list(
    input: AdminProductFilter & { page: number; limit: number },
  ): Promise<Page<AdminProductEntity>>;
  getById(id: string): Promise<AdminProductEntity>;
  create(input: CreateProductInput): Promise<AdminProductEntity>;
  update(id: string, input: UpdateProductInput): Promise<AdminProductEntity>;
  delete(id: string): Promise<void>;
}
