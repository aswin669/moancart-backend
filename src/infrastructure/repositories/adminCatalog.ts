import { Prisma, type Banner } from '@prisma/client';

import type {
  AdminProductFilter,
  BannerData,
  CategoryData,
  ExpectedStock,
  IAdminCatalogRepository,
  ProductData,
} from '../../domain/repositories/IAdminCatalogRepository';
import type {
  AdminBannerEntity,
  AdminCategoryEntity,
  AdminProductEntity,
} from '../../domain/types/admin';
import type { ProductSizeEntity } from '../../domain/types/catalog';
import { LOW_STOCK } from '../../utils/stock';
import { runTransaction } from '../../utils/transaction';
import { prisma } from '../prisma';
import { lockProduct, mapProduct, type ProductRow, WITH_DETAILS } from './product';

const WITH_COUNT = {
  _count: { select: { products: true } },
} satisfies Prisma.CategoryInclude;

type CategoryRow = Prisma.CategoryGetPayload<{ include: typeof WITH_COUNT }>;

/** Few left in all, or one of the sizes sold out. */
export const RUNNING_LOW = {
  OR: [{ stock: { lte: LOW_STOCK } }, { sizes: { some: { stock: 0 } } }],
} satisfies Prisma.ProductWhereInput;

const sizeRows = (sizes: ProductSizeEntity[]) =>
  sizes.map(({ name, stock }, position) => ({ size: name, stock, position }));

function mapAdminProduct(row: ProductRow): AdminProductEntity {
  return {
    ...mapProduct(row),
    status: row.status,
    supplierUrl: row.supplierUrl,
    costPrice: row.costPrice?.toNumber() ?? null,
  };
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
  if (filter.stock === 'low') where.AND = RUNNING_LOW;
  return where;
}

export class AdminCatalogRepository implements IAdminCatalogRepository {
  async findProducts(
    filter: AdminProductFilter,
    options: { skip: number; take: number },
  ): Promise<AdminProductEntity[]> {
    const rows = await prisma.product.findMany({
      where: productWhere(filter),
      include: WITH_DETAILS,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...options,
    });
    return rows.map(mapAdminProduct);
  }

  async countProducts(filter: AdminProductFilter): Promise<number> {
    return prisma.product.count({ where: productWhere(filter) });
  }

  async findProductById(id: string): Promise<AdminProductEntity | null> {
    const row = await prisma.product.findUnique({ where: { id }, include: WITH_DETAILS });
    return row ? mapAdminProduct(row) : null;
  }

  async createProduct(data: ProductData & { slug: string }): Promise<AdminProductEntity> {
    const { sizes, ...product } = data;
    return mapAdminProduct(
      await prisma.product.create({
        data: { ...product, sizes: { create: sizeRows(sizes) } },
        include: WITH_DETAILS,
      }),
    );
  }

  async updateProduct(
    id: string,
    data: Partial<ProductData>,
    expected: ExpectedStock = {},
  ): Promise<AdminProductEntity | null> {
    const { sizes, ...product } = data;
    return runTransaction(async (tx) => {
      await lockProduct(id, tx);
      const row = await tx.product.findUnique({ where: { id }, include: WITH_DETAILS });
      if (!row) return null;
      if (expected.stock !== undefined && expected.stock !== row.stock) return null;
      if (
        expected.sizes &&
        JSON.stringify(sizeRows(expected.sizes)) !==
          JSON.stringify(sizeRows(mapProduct(row).sizes))
      ) {
        return null;
      }
      if (sizes) await tx.productSize.deleteMany({ where: { productId: id } });
      return mapAdminProduct(
        await tx.product.update({
          where: { id },
          data: { ...product, ...(sizes ? { sizes: { create: sizeRows(sizes) } } : {}) },
          include: WITH_DETAILS,
        }),
      );
    });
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
