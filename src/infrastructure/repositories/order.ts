import type { Prisma } from '@prisma/client';

import type {
  CreateOrderData,
  IOrderRepository,
} from '../../domain/repositories/IOrderRepository';
import type { OrderEntity, OrderStatus } from '../../domain/types/order';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';
import { mapItemReturn } from './return';

export const WITH_ITEMS = {
  items: { include: { returnRequest: true } },
} satisfies Prisma.OrderInclude;

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof WITH_ITEMS }>;

export function mapOrder(row: OrderRow): OrderEntity {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    status: row.status,
    paymentMethod: row.paymentMethod,
    subtotal: row.subtotal.toNumber(),
    discount: row.discount.toNumber(),
    couponCode: row.couponCode,
    shippingFee: row.shippingFee.toNumber(),
    total: row.total.toNumber(),
    address: {
      name: row.name,
      phone: row.phone,
      line1: row.line1,
      line2: row.line2,
      city: row.city,
      state: row.state,
      postalCode: row.postalCode,
      country: row.country,
    },
    items: row.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      slug: item.slug,
      image: item.image,
      size: item.size,
      unitPrice: item.unitPrice.toNumber(),
      qty: item.qty,
      return: item.returnRequest && mapItemReturn(item.returnRequest),
    })),
    courier: row.courier,
    trackingNumber: row.trackingNumber,
    trackingUrl: row.trackingUrl,
    createdAt: row.createdAt,
    deliveredAt: row.deliveredAt,
  };
}

export class OrderRepository implements IOrderRepository {
  async create(
    data: CreateOrderData,
    tx: PrismaTransactionClient,
  ): Promise<OrderEntity> {
    const { address, items, ...order } = data;
    // Kept with the order: what the product costs may change later.
    const products = await tx.product.findMany({
      where: { id: { in: items.map((item) => item.productId) } },
      select: { id: true, costPrice: true },
    });
    const costs = new Map(products.map((product) => [product.id, product.costPrice]));
    const row = await tx.order.create({
      data: {
        ...order,
        ...address,
        items: {
          create: items.map((item) => ({ ...item, costPrice: costs.get(item.productId) })),
        },
      },
      include: WITH_ITEMS,
    });
    return mapOrder(row);
  }

  async findByUser(userId: string): Promise<OrderEntity[]> {
    const rows = await prisma.order.findMany({
      where: { userId },
      include: WITH_ITEMS,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(mapOrder);
  }

  async findByNumber(
    userId: string,
    orderNumber: string,
    tx?: PrismaTransactionClient,
  ): Promise<OrderEntity | null> {
    const row = await (tx ?? prisma).order.findFirst({
      where: { userId, orderNumber },
      include: WITH_ITEMS,
    });
    return row ? mapOrder(row) : null;
  }

  async changeStatus(
    id: string,
    from: OrderStatus[],
    to: OrderStatus,
    tx: PrismaTransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.order.updateMany({
      where: { id, status: { in: from } },
      data: { status: to, ...(to === 'DELIVERED' ? { deliveredAt: new Date() } : {}) },
    });
    return count === 1;
  }
}
