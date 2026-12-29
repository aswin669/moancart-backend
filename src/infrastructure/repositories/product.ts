import { CategoryStatus, Prisma, ProductStatus } from '@prisma/client';

import type {
  IProductRepository,
  ProductFilter,
} from '../../domain/repositories/IProductRepository';
import type { ProductEntity, ProductSort } from '../../domain/types/catalog';
import { discountPercent } from '../../utils/pricing';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

export const WITH_DETAILS = {
  category: { select: { id: true, name: true, slug: true } },
  sizes: { select: { size: true, stock: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.ProductInclude;

export type ProductRow = Prisma.ProductGetPayload<{ include: typeof WITH_DETAILS }>;

/** Holds the product until the transaction ends, so changes to it cannot overlap. */
export async function lockProduct(id: string, tx: PrismaTransactionClient): Promise<void> {
  await tx.$queryRaw`SELECT id FROM products WHERE id = ${id} FOR UPDATE`;
}

/** What a shopper may see. */
export const ON_SHELF = {
  status: ProductStatus.Active,
  category: { status: CategoryStatus.Active },
} satisfies Prisma.ProductWhereInput;

export function mapProduct(row: ProductRow): ProductEntity {
  const price = row.price.toNumber();
  const oldPrice = row.oldPrice?.toNumber() ?? null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku,
    description: row.description,
    price,
    oldPrice,
    discount: discountPercent(price, oldPrice),
    stock: row.stock,
    isDeal: row.isDeal,
    isFeatured: row.isFeatured,
    image: row.image,
    gallery: row.gallery,
    video: row.video,
    specs: (row.specs ?? {}) as Record<string, string>,
    sizes: row.sizes.map(({ size, stock }) => ({ name: size, stock })),
    rating: row.rating.toNumber(),
    reviewCount: row.reviewCount,
    category: row.category,
    createdAt: row.createdAt,
  };
}

/** `id` last, so products that tie never repeat or go missing between pages. */
const ORDER: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  price_asc: [{ price: 'asc' }, { id: 'asc' }],
  price_desc: [{ price: 'desc' }, { id: 'asc' }],
};

function buildWhere(filter: ProductFilter): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    status: ProductStatus.Active,
    category: {
      status: CategoryStatus.Active,
      ...(filter.category ? { slug: filter.category } : {}),
    },
  };
  if (filter.search) {
    const contains = { contains: filter.search, mode: 'insensitive' as const };
    where.OR = [
      { name: contains },
      { description: contains },
      { category: { name: contains } },
    ];
  }
  if (filter.minPrice !== undefined || filter.maxPrice !== undefined) {
    where.price = { gte: filter.minPrice, lte: filter.maxPrice };
  }
  if (filter.onSale) where.oldPrice = { gt: prisma.product.fields.price };
  if (filter.isDeal) where.isDeal = true;
  if (filter.isFeatured) where.isFeatured = true;
  if (filter.inStock) where.stock = { gt: 0 };
  if (filter.excludeId) where.id = { not: filter.excludeId };
  return where;
}

export class ProductRepository implements IProductRepository {
  async findMany(
    filter: ProductFilter,
    options: { sort?: ProductSort; skip?: number; take: number },
  ): Promise<ProductEntity[]> {
    const rows = await prisma.product.findMany({
      where: buildWhere(filter),
      include: WITH_DETAILS,
      orderBy: ORDER[options.sort ?? 'newest'],
      skip: options.skip,
      take: options.take,
    });
    return rows.map(mapProduct);
  }

  async count(filter: ProductFilter): Promise<number> {
    return prisma.product.count({ where: buildWhere(filter) });
  }

  async findById(
    id: string,
    tx?: PrismaTransactionClient,
  ): Promise<ProductEntity | null> {
    const row = await (tx ?? prisma).product.findFirst({
      where: { id, ...ON_SHELF },
      include: WITH_DETAILS,
    });
    return row ? mapProduct(row) : null;
  }

  async findBySlug(slug: string): Promise<ProductEntity | null> {
    const row = await prisma.product.findFirst({
      where: { slug, ...ON_SHELF },
      include: WITH_DETAILS,
    });
    return row ? mapProduct(row) : null;
  }

  async takeStock(
    id: string,
    size: string | null,
    qty: number,
    tx: PrismaTransactionClient,
  ): Promise<boolean> {
    // The product first: its row is what every other change of its stock waits for.
    const { count } = await tx.product.updateMany({
      where: { id, stock: { gte: qty }, ...(size === null ? { sizes: { none: {} } } : {}) },
      data: { stock: { decrement: qty } },
    });
    if (count === 0 || size === null) return count === 1;

    const inSize = await tx.productSize.updateMany({
      where: { productId: id, size, stock: { gte: qty } },
      data: { stock: { decrement: qty } },
    });
    return inSize.count === 1;
  }

  async returnStock(
    id: string,
    size: string | null,
    qty: number,
    tx: PrismaTransactionClient,
  ): Promise<void> {
    await lockProduct(id, tx);
    if (size !== null) {
      const { count } = await tx.productSize.updateMany({
        where: { productId: id, size },
        data: { stock: { increment: qty } },
      });
      if (count === 0) return;
    }
    await tx.product.updateMany({
      where: { id, ...(size === null ? { sizes: { none: {} } } : {}) },
      data: { stock: { increment: qty } },
    });
  }
}
