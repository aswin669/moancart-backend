import type { ICategoryRepository } from '../../../domain/repositories/ICategoryRepository';
import type { IStorefrontCategoryService } from '../../../domain/services/IStorefrontCategoryService';
import type { CategoryEntity } from '../../../domain/types/catalog';
import { NotFoundError } from '../../../utils/errors';

export class StorefrontCategoryService implements IStorefrontCategoryService {
  constructor(private readonly categoryRepo: ICategoryRepository) {}

  async listActive(): Promise<CategoryEntity[]> {
    return this.categoryRepo.findActive();
  }

  async getActiveBySlug(slug: string): Promise<CategoryEntity> {
    const category = await this.categoryRepo.findActiveBySlug(slug);
    if (!category) throw new NotFoundError('Category not found');
    return category;
  }
}
