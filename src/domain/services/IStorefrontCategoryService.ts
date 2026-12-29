import type { CategoryEntity } from '../types/catalog';

export interface IStorefrontCategoryService {
  listActive(): Promise<CategoryEntity[]>;
  getActiveBySlug(slug: string): Promise<CategoryEntity>;
}
