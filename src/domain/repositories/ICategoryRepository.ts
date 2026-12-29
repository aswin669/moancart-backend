import type { CategoryEntity } from '../types/catalog';

export interface ICategoryRepository {
  /** Active categories with their number of active products. */
  findActive(): Promise<CategoryEntity[]>;
  findActiveBySlug(slug: string): Promise<CategoryEntity | null>;
}
