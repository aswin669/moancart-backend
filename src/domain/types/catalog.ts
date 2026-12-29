export interface CategoryEntity {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  description: string | null;
  sortOrder: number;
  productCount: number;
}

export interface ProductSizeEntity {
  name: string;
  stock: number;
}

export interface ProductEntity {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  price: number;
  oldPrice: number | null;
  /** Whole percent off, or null when not reduced. */
  discount: number | null;
  /** For a product with sizes: all sizes together. */
  stock: number;
  isDeal: boolean;
  isFeatured: boolean;
  image: string;
  gallery: string[];
  video: string | null;
  specs: Record<string, string>;
  sizes: ProductSizeEntity[];
  /** Average of the reviews shown in the shop; 0 without any. */
  rating: number;
  reviewCount: number;
  category: { id: string; name: string; slug: string };
  createdAt: Date;
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc';

export interface ProductPage {
  items: ProductEntity[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BannerEntity {
  id: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  ctaLabel: string;
  ctaLink: string;
  image: string;
}

export interface HomeData {
  banners: BannerEntity[];
  categories: CategoryEntity[];
  deals: ProductEntity[];
  featured: ProductEntity[];
  newArrivals: ProductEntity[];
}
