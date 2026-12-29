import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type {
  IStorefrontProductService,
  ProductListInput,
} from '../../../domain/services/IStorefrontProductService';
import type { ProductEntity, ProductPage } from '../../../domain/types/catalog';
import { NotFoundError } from '../../../utils/errors';

const RELATED = 5;

export class StorefrontProductService implements IStorefrontProductService {
  constructor(private readonly productRepo: IProductRepository) {}

  async list(input: ProductListInput): Promise<ProductPage> {
    const { sort, page, limit, ...filter } = input;
    const [items, total] = await Promise.all([
      this.productRepo.findMany(filter, { sort, skip: (page - 1) * limit, take: limit }),
      this.productRepo.count(filter),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async getBySlug(slug: string): Promise<ProductEntity & { related: ProductEntity[] }> {
    const product = await this.productRepo.findBySlug(slug);
    if (!product) throw new NotFoundError('Product not found');

    const related = await this.productRepo.findMany(
      { category: product.category.slug, excludeId: product.id, inStock: true },
      { take: RELATED },
    );
    return { ...product, related };
  }
}
