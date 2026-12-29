import { Prisma, type Banner } from '@prisma/client';

import type {
  AdminProductFilter,
  BannerData,
  CategoryData,
  IAdminCatalogRepository,
  ProductData,
} from '../../domain/repositories/IAdminCatalogRepository';
import type {
  AdminBannerEntity,
  AdminCategoryEntity,
  AdminProductEntity,
} from '../../domain/types/admin';
import { LOW_STOCK } from '../../utils/stock';
import { prisma } from '../prisma';
import { mapProduct, type ProductRow, WITH_CATEGORY } from './product';

const WITH_COUNT = {
  _count: { select: { products: true } },
} satisfies Prisma.CategoryInclude;

type CategoryRow = Prisma.CategoryGetPayload<{ include: typeof WITH_COUNT }>;

function mapAdminProduct(row: ProductRow): AdminProductEntity {
  return { ...mapProduct(row), status: row.status };
}

function mapCategory(row: CategoryRow): AdminCategoryEntity {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: row.icon,
    description: row.description,
    status: row.status,
    sortOrder: row.sortOrder,
    productCount: row._count.products,
  };
}

function mapBanner(row: Banner): AdminBannerEntity {
  return {
    id: row.id,
    eyebrow: row.eyebrow,
    title: row.title,
    subtitle: row.subtitle,
    ctaLabel: row.ctaLabel,
    ctaLink: row.ctaLink,
    image: row.image,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
  };
}

function productWhere(filter: AdminProductFilter): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (filter.search) {
    const contains = { contains: filter.search, mode: 'insensitive' as const };
    where.OR = [{ name: contains }, { sku: contains }];
  }
  if (filter.categoryId) where.categoryId = filter.categoryId;
  if (filter.status) where.status = filter.status;
  if (filter.stock === 'out') where.stock = 0;
  if (filter.stock === 'low') where.stock = { lte: LOW_STOCK };
  return where;
}

export class AdminCatalogRepository implements IAdminCatalogRepository {
  async findProducts(
    filter: AdminProductFilter,
    options: { skip: number; take: number },
  ): Promise<AdminProductEntity[]> {
    const rows = await prisma.product.findMany({
      where: productWhere(filter),
      include: WITH_CATEGORY,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...options,
    });
    return rows.map(mapAdminProduct);
  }

  async countProducts(filter: AdminProductFilter): Promise<number> {
    return prisma.product.count({ where: productWhere(filter) });
  }

  async findProductById(id: string): Promise<AdminProductEntity | null> {
    const row = await prisma.product.findUnique({ where: { id }, include: WITH_CATEGORY });
    return row ? mapAdminProduct(row) : null;
  }

  async createProduct(data: ProductData & { slug: string }): Promise<AdminProductEntity> {
    return mapAdminProduct(
      await prisma.product.create({ data, include: WITH_CATEGORY }),
    );
  }

  async updateProduct(
    id: string,
    data: Partial<ProductData>,
    expectedStock?: number,
  ): Promise<AdminProductEntity | null> {
    const { count } = await prisma.product.updateMany({
      where: { id, ...(expectedStock !== undefined ? { stock: expectedStock } : {}) },
      data,
    });
    return count === 1 ? this.findProductById(id) : null;
  }

  async deleteProduct(id: string): Promise<void> {
    await prisma.product.deleteMany({ where: { id } });
  }

  async productSlugExists(slug: string): Promise<boolean> {
    return (await prisma.product.count({ where: { slug } })) > 0;
  }

  async findCategories(): Promise<AdminCategoryEntity[]> {
    const rows = await prisma.category.findMany({
      include: WITH_COUNT,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(mapCategory);
  }

  async findCategoryById(id: string): Promise<AdminCategoryEntity | null> {
    const row = await prisma.category.findUnique({ where: { id }, include: WITH_COUNT });
    return row ? mapCategory(row) : null;
  }

  async createCategory(
    data: CategoryData & { slug: string },
  ): Promise<AdminCategoryEntity> {
    return mapCategory(await prisma.category.create({ data, include: WITH_COUNT }));
  }

  async updateCategory(
    id: string,
    data: Partial<CategoryData>,
  ): Promise<AdminCategoryEntity> {
    return mapCategory(
      await prisma.category.update({ where: { id }, data, include: WITH_COUNT }),
    );
  }

  async deleteCategory(id: string): Promise<void> {
    await prisma.category.delete({ where: { id } });
  }

  async categorySlugExists(slug: string): Promise<boolean> {
    return (await prisma.category.count({ where: { slug } })) > 0;
  }

  async findBanners(): Promise<AdminBannerEntity[]> {
    const rows = await prisma.banner.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(mapBanner);
  }

  async findBannerById(id: string): Promise<AdminBannerEntity | null> {
    const row = await prisma.banner.findUnique({ where: { id } });
    return row ? mapBanner(row) : null;
  }

  async createBanner(data: BannerData): Promise<AdminBannerEntity> {
    return mapBanner(await prisma.banner.create({ data }));
  }

  async updateBanner(
    id: string,
    data: Partial<BannerData>,
  ): Promise<AdminBannerEntity | null> {
    const { count } = await prisma.banner.updateMany({ where: { id }, data });
    return count === 1 ? this.findBannerById(id) : null;
  }

  async deleteBanner(id: string): Promise<boolean> {
    return (await prisma.banner.deleteMany({ where: { id } })).count === 1;
  }
}
