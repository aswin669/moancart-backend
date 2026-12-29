import type { IProductRepository } from '../domain/repositories/IProductRepository';
import type { OrderEntity, OrderStatus } from '../domain/types/order';
import type { PrismaTransactionClient } from './transaction';

/** A shipped order can still be cancelled: the parcel was refused or came back. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

/** Puts a cancelled order's items back on the shelf. */
export async function returnOrderStock(
  productRepo: IProductRepository,
  order: Pick<OrderEntity, 'items'>,
  tx: PrismaTransactionClient,
): Promise<void> {
  // Always in the same order, so two orders cannot wait on each other's products.
  const byProduct = [...order.items].sort((a, b) =>
    (a.productId ?? '') < (b.productId ?? '') ? -1 : 1,
  );
  for (const item of byProduct) {
    if (!item.productId) continue;
    await productRepo.returnStock(item.productId, item.size, item.qty, tx);
  }
}
