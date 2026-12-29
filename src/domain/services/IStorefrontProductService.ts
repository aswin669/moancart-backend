import type { ProductFilter } from '../repositories/IProductRepository';
import type { ProductEntity, ProductPage, ProductSort } from '../types/catalog';

export interface ProductListInput
  extends Pick<
    ProductFilter,
    'category' | 'search' | 'minPrice' | 'maxPrice' | 'onSale' | 'inStock'
  > {
  sort: ProductSort;
  page: number;
  limit: number;
}

export interface IStorefrontProductService {
  list(input: ProductListInput): Promise<ProductPage>;
  getBySlug(slug: string): Promise<ProductEntity & { related: ProductEntity[] }>;
}
