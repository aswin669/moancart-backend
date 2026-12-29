import { CategoryStatus, Prisma, ProductStatus } from '@prisma/client';

import type { ICategoryRepository } from '../../domain/repositories/ICategoryRepository';
import type { CategoryEntity } from '../../domain/types/catalog';
import { prisma } from '../prisma';

const WITH_COUNT = {
  _count: { select: { products: { where: { status: ProductStatus.Active } } } },
} satisfies Prisma.CategoryInclude;

type CategoryRow = Prisma.CategoryGetPayload<{ include: typeof WITH_COUNT }>;

function mapCategory(row: CategoryRow): CategoryEntity {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: row.icon,
    description: row.description,
    sortOrder: row.sortOrder,
    productCount: row._count.products,
  };
}

export class CategoryRepository implements ICategoryRepository {
  async findActive(): Promise<CategoryEntity[]> {
    const rows = await prisma.category.findMany({
      where: { status: CategoryStatus.Active },
      include: WITH_COUNT,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(mapCategory);
  }

  async findActiveBySlug(slug: string): Promise<CategoryEntity | null> {
    const row = await prisma.category.findFirst({
      where: { slug, status: CategoryStatus.Active },
      include: WITH_COUNT,
    });
    return row ? mapCategory(row) : null;
  }
}
