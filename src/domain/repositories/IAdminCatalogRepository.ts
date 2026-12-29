import type {
  AdminBannerEntity,
  AdminCategoryEntity,
  AdminProductEntity,
  CategoryStatus,
  ProductStatus,
} from '../types/admin';
import type { ProductSizeEntity } from '../types/catalog';

export interface AdminProductFilter {
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
  stock?: 'low' | 'out';
}

export interface ProductData {
  categoryId: string;
  name: string;
  sku: string;
  description: string | null;
  price: number;
  oldPrice: number | null;
  stock: number;
  status: ProductStatus;
  isDeal: boolean;
  isFeatured: boolean;
  image: string;
  gallery: string[];
  video: string | null;
  specs: Record<string, string>;
  sizes: ProductSizeEntity[];
  supplierUrl: string | null;
  costPrice: number | null;
}

/** The stock a form was opened with. */
export interface ExpectedStock {
  stock?: number;
  sizes?: ProductSizeEntity[];
}

export interface CategoryData {
  name: string;
  icon: string | null;
  description: string | null;
  status: CategoryStatus;
  sortOrder: number;
}

export type BannerData = Omit<AdminBannerEntity, 'id'>;

/** Catalogue as staff see it: every status included. */
export interface IAdminCatalogRepository {
  findProducts(
    filter: AdminProductFilter,
    options: { skip: number; take: number },
  ): Promise<AdminProductEntity[]>;
  countProducts(filter: AdminProductFilter): Promise<number>;
  findProductById(id: string): Promise<AdminProductEntity | null>;
  createProduct(data: ProductData & { slug: string }): Promise<AdminProductEntity>;
  /**
   * With `expected`, saves only while the stock is still that, so a sale
   * made while the form was open is not overwritten. Null when it was not.
   */
  updateProduct(
    id: string,
    data: Partial<ProductData>,
    expected?: ExpectedStock,
  ): Promise<AdminProductEntity | null>;
  deleteProduct(id: string): Promise<void>;
  productSlugExists(slug: string): Promise<boolean>;

  findCategories(): Promise<AdminCategoryEntity[]>;
  findCategoryById(id: string): Promise<AdminCategoryEntity | null>;
  createCategory(data: CategoryData & { slug: string }): Promise<AdminCategoryEntity>;
  updateCategory(id: string, data: Partial<CategoryData>): Promise<AdminCategoryEntity>;
  deleteCategory(id: string): Promise<void>;
  categorySlugExists(slug: string): Promise<boolean>;

  findBanners(): Promise<AdminBannerEntity[]>;
  findBannerById(id: string): Promise<AdminBannerEntity | null>;
  createBanner(data: BannerData): Promise<AdminBannerEntity>;
  /** Null when there is no such banner. */
  updateBanner(id: string, data: Partial<BannerData>): Promise<AdminBannerEntity | null>;
  deleteBanner(id: string): Promise<boolean>;
}
