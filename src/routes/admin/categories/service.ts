import type {
  CategoryData,
  IAdminCatalogRepository,
} from '../../../domain/repositories/IAdminCatalogRepository';
import type { IAdminCategoryService } from '../../../domain/services/IAdminCategoryService';
import type { AdminCategoryEntity } from '../../../domain/types/admin';
import { ConflictError, NotFoundError } from '../../../utils/errors';
import { uniqueSlug } from '../../../utils/slug';

const IN_USE = 'Move or delete the products in this category first';

export class AdminCategoryService implements IAdminCategoryService {
  constructor(private readonly catalogRepo: IAdminCatalogRepository) {}

  async list(): Promise<AdminCategoryEntity[]> {
    return this.catalogRepo.findCategories();
  }

  async getById(id: string): Promise<AdminCategoryEntity> {
    const category = await this.catalogRepo.findCategoryById(id);
    if (!category) throw new NotFoundError('Category not found');
    return category;
  }

  async create(input: CategoryData): Promise<AdminCategoryEntity> {
    const slug = await uniqueSlug(input.name, (s) => this.catalogRepo.categorySlugExists(s));
    return this.catalogRepo.createCategory({ ...input, slug });
  }

  async update(id: string, input: Partial<CategoryData>): Promise<AdminCategoryEntity> {
    await this.getById(id);
    return this.catalogRepo.updateCategory(id, input);
  }

  async delete(id: string): Promise<void> {
    const category = await this.getById(id);
    if (category.productCount > 0) throw new ConflictError(IN_USE);
    await this.catalogRepo.deleteCategory(id).catch((err: { code?: string }) => {
      // A product was added in the meantime.
      if (err.code === 'P2003') throw new ConflictError(IN_USE);
      throw err;
    });
  }
}
