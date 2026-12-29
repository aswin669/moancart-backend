import type { Prisma, ReturnRequest } from '@prisma/client';

import type {
  AdminReturnFilter,
  CreateReturnData,
  IReturnRepository,
  ReturnUpdateData,
} from '../../domain/repositories/IReturnRepository';
import type {
  AdminReturnEntity,
  ItemReturnEntity,
  ReturnStatus,
} from '../../domain/types/return';
import { roundMoney } from '../../utils/pricing';
import { NEXT_RETURN_STATUSES } from '../../utils/returnStatus';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

const FOR_ADMIN = {
  orderItem: {
    include: {
      product: { select: { costPrice: true } },
      order: { include: { user: { select: { id: true, name: true, email: true } } } },
    },
  },
} satisfies Prisma.ReturnRequestInclude;

type AdminReturnRow = Prisma.ReturnRequestGetPayload<{ include: typeof FOR_ADMIN }>;

export function mapItemReturn(row: ReturnRequest): ItemReturnEntity {
  return {
    status: row.status,
    qty: row.qty,
    reason: row.reason,
    reply: row.reply,
    refundAmount: row.refundAmount?.toNumber() ?? null,
    createdAt: row.createdAt,
  };
}

function mapAdminReturn(row: AdminReturnRow): AdminReturnEntity {
  const { order, product, ...item } = row.orderItem;
  const value = item.unitPrice.toNumber() * row.qty;
  const subtotal = order.subtotal.toNumber();
  const costPrice = item.costPrice ?? product?.costPrice;
  return {
    ...mapItemReturn(row),
    id: row.id,
    details: row.details,
    refundTo: row.refundTo,
    costRecovered: row.costRecovered?.toNumber() ?? null,
    paid: roundMoney(value - (value / subtotal) * order.discount.toNumber()),
    cost: costPrice ? roundMoney(costPrice.toNumber() * row.qty) : null,
    nextStatuses: NEXT_RETURN_STATUSES[row.status],
    item: {
      productId: item.productId,
      name: item.name,
      image: item.image,
      size: item.size,
      supplierOrderNumber: item.supplierOrderNumber,
    },
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      total: order.total.toNumber(),
      deliveredAt: order.deliveredAt,
    },
    customer: { ...order.user, phone: order.phone },
  };
}

function adminWhere(filter: AdminReturnFilter): Prisma.ReturnRequestWhereInput {
  const where: Prisma.ReturnRequestWhereInput = { status: filter.status };
  if (filter.search) {
    const contains = { contains: filter.search, mode: 'insensitive' as const };
    where.orderItem = {
      OR: [
        { name: contains },
        { order: { orderNumber: contains } },
        { order: { name: contains } },
        { order: { phone: contains } },
        { order: { user: { email: contains } } },
      ],
    };
  }
  return where;
}

export class ReturnRepository implements IReturnRepository {
  async create(data: CreateReturnData): Promise<boolean> {
    const { count } = await prisma.returnRequest.createMany({ data, skipDuplicates: true });
    return count === 1;
  }

  async findForAdmin(
    filter: AdminReturnFilter,
    options: { skip: number; take: number },
  ): Promise<AdminReturnEntity[]> {
    const rows = await prisma.returnRequest.findMany({
      where: adminWhere(filter),
      include: FOR_ADMIN,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...options,
    });
    return rows.map(mapAdminReturn);
  }

  async countForAdmin(filter: AdminReturnFilter): Promise<number> {
    return prisma.returnRequest.count({ where: adminWhere(filter) });
  }

  async findById(id: string): Promise<AdminReturnEntity | null> {
    const row = await prisma.returnRequest.findUnique({ where: { id }, include: FOR_ADMIN });
    return row && mapAdminReturn(row);
  }

  async update(
    id: string,
    from: ReturnStatus[],
    data: ReturnUpdateData,
    tx: PrismaTransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.returnRequest.updateMany({
      where: { id, status: { in: from } },
      data,
    });
    return count === 1;
  }

  async lockRefunded(orderId: string, tx: PrismaTransactionClient): Promise<number> {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
    const { _sum } = await tx.returnRequest.aggregate({
      where: { orderItem: { orderId } },
      _sum: { refundAmount: true },
    });
    return _sum.refundAmount?.toNumber() ?? 0;
  }
}
