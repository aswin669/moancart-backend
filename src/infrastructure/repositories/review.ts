import { OrderStatus, Prisma } from '@prisma/client';

import type {
  AdminReviewFilter,
  IReviewRepository,
  ReviewData,
} from '../../domain/repositories/IReviewRepository';
import type {
  AdminReviewEntity,
  OwnReviewEntity,
  ReviewEntity,
  ReviewSummary,
} from '../../domain/types/review';
import { runTransaction, type PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';
import { lockProduct } from './product';

const FOR_ADMIN = {
  user: { select: { id: true, name: true, email: true } },
  product: { select: { id: true, name: true, slug: true, image: true } },
} satisfies Prisma.ReviewInclude;

type AdminReviewRow = Prisma.ReviewGetPayload<{ include: typeof FOR_ADMIN }>;

const OWN = { rating: true, comment: true, isHidden: true } satisfies Prisma.ReviewSelect;

/** "Anjali Krishnan" becomes "Anjali K." */
function publicName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${[...parts[parts.length - 1]][0].toUpperCase()}.`;
}

function mapAdminReview({ user, ...row }: AdminReviewRow): AdminReviewEntity {
  return {
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    isHidden: row.isHidden,
    createdAt: row.createdAt,
    customer: user,
    product: row.product,
  };
}

function adminWhere(filter: AdminReviewFilter): Prisma.ReviewWhereInput {
  const where: Prisma.ReviewWhereInput = { rating: filter.rating, isHidden: filter.isHidden };
  if (filter.search) {
    const contains = { contains: filter.search, mode: 'insensitive' as const };
    where.OR = [
      { comment: contains },
      { product: { name: contains } },
      { user: { name: contains } },
      { user: { email: contains } },
    ];
  }
  return where;
}

/** Makes a change to a product's reviews, then adds up its rating again. */
async function changeReviews<T>(
  productId: string,
  change: (tx: PrismaTransactionClient) => Promise<T>,
): Promise<T> {
  return runTransaction(async (tx) => {
    // Two reviews at once would each miss the other in the average.
    await lockProduct(productId, tx);
    const result = await change(tx);
    const { _avg, _count } = await tx.review.aggregate({
      where: { productId, isHidden: false },
      _avg: { rating: true },
      _count: true,
    });
    await tx.product.updateMany({
      where: { id: productId },
      data: { rating: _avg.rating ?? 0, reviewCount: _count },
    });
    return result;
  });
}

export class ReviewRepository implements IReviewRepository {
  async findShown(
    productId: string,
    options: { skip: number; take: number },
  ): Promise<ReviewEntity[]> {
    const rows = await prisma.review.findMany({
      where: { productId, isHidden: false },
      include: { user: { select: { name: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...options,
    });
    return rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      author: publicName(row.user.name),
      createdAt: row.createdAt,
    }));
  }

  async summary(productId: string): Promise<ReviewSummary> {
    const groups = await prisma.review.groupBy({
      by: ['rating'],
      where: { productId, isHidden: false },
      _count: true,
    });
    const stars = [1, 2, 3, 4, 5].map((n) => groups.find((g) => g.rating === n)?._count ?? 0);
    const count = stars.reduce((sum, n) => sum + n, 0);
    const points = stars.reduce((sum, n, index) => sum + n * (index + 1), 0);
    return { average: count ? Math.round((points / count) * 100) / 100 : 0, count, stars };
  }

  async findOwn(userId: string, productId: string): Promise<OwnReviewEntity | null> {
    return prisma.review.findUnique({
      where: { productId_userId: { productId, userId } },
      select: OWN,
    });
  }

  async hasReceived(userId: string, productId: string): Promise<boolean> {
    const count = await prisma.order.count({
      where: { userId, status: OrderStatus.DELIVERED, items: { some: { productId } } },
    });
    return count > 0;
  }

  async save(
    userId: string,
    productId: string,
    data: ReviewData,
  ): Promise<OwnReviewEntity> {
    return changeReviews(productId, (tx) =>
      tx.review.upsert({
        where: { productId_userId: { productId, userId } },
        create: { ...data, productId, userId },
        update: data,
        select: OWN,
      }),
    );
  }

  async deleteOwn(userId: string, productId: string): Promise<void> {
    await changeReviews(productId, (tx) =>
      tx.review.deleteMany({ where: { productId, userId } }),
    );
  }

  async findForAdmin(
    filter: AdminReviewFilter,
    options: { skip: number; take: number },
  ): Promise<AdminReviewEntity[]> {
    const rows = await prisma.review.findMany({
      where: adminWhere(filter),
      include: FOR_ADMIN,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...options,
    });
    return rows.map(mapAdminReview);
  }

  async countForAdmin(filter: AdminReviewFilter): Promise<number> {
    return prisma.review.count({ where: adminWhere(filter) });
  }

  async setHidden(id: string, isHidden: boolean): Promise<AdminReviewEntity | null> {
    const review = await prisma.review.findUnique({
      where: { id },
      select: { productId: true },
    });
    if (!review) return null;
    return changeReviews(review.productId, async (tx) => {
      await tx.review.updateMany({ where: { id }, data: { isHidden } });
      const row = await tx.review.findUnique({ where: { id }, include: FOR_ADMIN });
      return row && mapAdminReview(row);
    });
  }
}
