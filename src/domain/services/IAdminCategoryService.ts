import type { CategoryData } from '../repositories/IAdminCatalogRepository';
import type { AdminCategoryEntity } from '../types/admin';

export interface IAdminCategoryService {
  list(): Promise<AdminCategoryEntity[]>;
  getById(id: string): Promise<AdminCategoryEntity>;
  create(input: CategoryData): Promise<AdminCategoryEntity>;
  update(id: string, input: Partial<CategoryData>): Promise<AdminCategoryEntity>;
  delete(id: string): Promise<void>;
}
