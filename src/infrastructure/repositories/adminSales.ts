import { OrderStatus as PrismaOrderStatus, Prisma } from '@prisma/client';

import type {
  AdminCustomerFilter,
  AdminOrderFilter,
  IAdminSalesRepository,
  SupplierOrderData,
} from '../../domain/repositories/IAdminSalesRepository';
import type {
  AdminCustomerEntity,
  AdminOrderEntity,
  DailySales,
  DashboardData,
  MonthlyTotals,
} from '../../domain/types/admin';
import type { TrackingData } from '../../domain/types/order';
import { NEXT_STATUSES } from '../../utils/orderStatus';
import { prisma } from '../prisma';
import { RUNNING_LOW } from './adminCatalog';
import { mapOrder } from './order';

const WITH_CUSTOMER = {
  items: {
    include: {
      returnRequest: true,
      product: { select: { supplierUrl: true, costPrice: true } },
    },
  },
  user: { select: { id: true, name: true, email: true } },
} satisfies Prisma.OrderInclude;

type AdminOrderRow = Prisma.OrderGetPayload<{ include: typeof WITH_CUSTOMER }>;

const NOT_CANCELLED = { status: { not: PrismaOrderStatus.CANCELLED } };

const CUSTOMER_FIELDS = {
  id: true,
  name: true,
  email: true,
  phone: true,
  status: true,
  createdAt: true,
  _count: { select: { orders: true } },
} satisfies Prisma.UserSelect;

type CustomerRow = Prisma.UserGetPayload<{ select: typeof CUSTOMER_FIELDS }>;

function mapAdminOrder(row: AdminOrderRow): AdminOrderEntity {
  const order = mapOrder(row);
  return {
    ...order,
    items: order.items.map((item, index) => {
      const { product, costPrice, supplierOrderNumber } = row.items[index];
      return {
        ...item,
        supplierUrl: product?.supplierUrl ?? null,
        costPrice: (costPrice ?? product?.costPrice)?.toNumber() ?? null,
        supplierOrderNumber,
      };
    }),
    customer: row.user,
    nextStatuses: NEXT_STATUSES[row.status],
  };
}

function orderWhere(filter: AdminOrderFilter): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (filter.status) where.status = filter.status;
  if (filter.search) {
    const contains = { contains: filter.search, mode: 'insensitive' as const };
    where.OR = [
      { orderNumber: contains },
      { name: contains },
      { phone: contains },
      { user: { email: contains } },
    ];
  }
  return where;
}

function customerWhere(filter: AdminCustomerFilter): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {};
  if (filter.status) where.status = filter.status;
  if (filter.search) {
    const contains = { contains: filter.search, mode: 'insensitive' as const };
    where.OR = [{ name: contains }, { email: contains }, { phone: contains }];
  }
  return where;
}

export class AdminSalesRepository implements IAdminSalesRepository {
  async findOrders(
    filter: AdminOrderFilter,
    options: { skip: number; take: number },
  ): Promise<AdminOrderEntity[]> {
    const rows = await prisma.order.findMany({
      where: orderWhere(filter),
      include: WITH_CUSTOMER,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...options,
    });
    return rows.map(mapAdminOrder);
  }

  async countOrders(filter: AdminOrderFilter): Promise<number> {
    return prisma.order.count({ where: orderWhere(filter) });
  }

  async findOrderByNumber(orderNumber: string): Promise<AdminOrderEntity | null> {
    const row = await prisma.order.findUnique({
      where: { orderNumber },
      include: WITH_CUSTOMER,
    });
    return row ? mapAdminOrder(row) : null;
  }

  async setSupplierOrder(
    orderNumber: string,
    itemId: string,
    data: SupplierOrderData,
  ): Promise<boolean> {
    const { count } = await prisma.orderItem.updateMany({
      where: { id: itemId, order: { orderNumber } },
      data,
    });
    return count === 1;
  }

  async setTracking(orderNumber: string, data: TrackingData): Promise<void> {
    await prisma.order.update({ where: { orderNumber }, data });
  }

  async findCustomers(
    filter: AdminCustomerFilter,
    options: { skip: number; take: number },
  ): Promise<AdminCustomerEntity[]> {
    const rows = await prisma.user.findMany({
      where: customerWhere(filter),
      select: CUSTOMER_FIELDS,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...options,
    });
    return this.withSpending(rows);
  }

  async countCustomers(filter: AdminCustomerFilter): Promise<number> {
    return prisma.user.count({ where: customerWhere(filter) });
  }

  async setCustomerStatus(
    id: string,
    status: 'ACTIVE' | 'BLOCKED',
  ): Promise<AdminCustomerEntity | null> {
    await prisma.user.updateMany({ where: { id }, data: { status } });
    const row = await prisma.user.findUnique({ where: { id }, select: CUSTOMER_FIELDS });
    return row ? (await this.withSpending([row]))[0] : null;
  }

  async dailySales(days: number, timeZone: string): Promise<DailySales[]> {
    // createdAt is stored in UTC without a zone, hence the two conversions.
    const rows = await prisma.$queryRaw<
      Array<{ date: string; orders: number; sales: Prisma.Decimal }>
    >`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
             COUNT(o.id)::int AS orders,
             COALESCE(SUM(o.total), 0) AS sales
      FROM generate_series(
             (now() AT TIME ZONE ${timeZone})::date - ${days - 1}::int,
             (now() AT TIME ZONE ${timeZone})::date,
             interval '1 day'
           ) AS d(day)
      LEFT JOIN orders o
        ON o.status <> 'CANCELLED'
       AND o."createdAt" >= (d.day::timestamp AT TIME ZONE ${timeZone}) AT TIME ZONE 'UTC'
       AND o."createdAt" < ((d.day + interval '1 day')::timestamp AT TIME ZONE ${timeZone}) AT TIME ZONE 'UTC'
      GROUP BY d.day
      ORDER BY d.day`;
    return rows.map((row) => ({ ...row, sales: Number(row.sales) }));
  }

  async monthlyTotals(months: number, timeZone: string): Promise<MonthlyTotals[]> {
    // Everything belongs to the month of the order, also refunds paid later.
    const rows = await prisma.$queryRaw<
      Array<Record<Exclude<keyof MonthlyTotals, 'month'>, Prisma.Decimal | number> & { month: string }>
    >`
      WITH items AS (
        SELECT i."orderId",
               SUM(i.qty * COALESCE(i."costPrice", p."costPrice", 0)) AS cost,
               SUM(COALESCE(r."costRecovered", 0)) AS recovered,
               SUM(COALESCE(r."refundAmount", 0)) AS refunds,
               COUNT(*) FILTER (WHERE COALESCE(i."costPrice", p."costPrice") IS NULL) AS "noCost"
        FROM order_items i
        LEFT JOIN products p ON p.id = i."productId"
        LEFT JOIN return_requests r ON r."orderItemId" = i.id
        GROUP BY i."orderId"
      )
      SELECT to_char(m.month, 'YYYY-MM') AS month,
             COUNT(o.id)::int AS orders,
             COALESCE(SUM(o.total), 0) AS sales,
             COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'DELIVERED'), 0) AS undelivered,
             COALESCE(SUM(i.refunds), 0) AS refunds,
             COALESCE(SUM(i.cost - i.recovered), 0) AS cost,
             COALESCE(SUM(i."noCost"), 0)::int AS "itemsWithoutCost"
      FROM generate_series(
             date_trunc('month', now() AT TIME ZONE ${timeZone}) - make_interval(months => ${months - 1}::int),
             date_trunc('month', now() AT TIME ZONE ${timeZone}),
             interval '1 month'
           ) AS m(month)
      LEFT JOIN orders o
        ON o.status <> 'CANCELLED'
       AND o."createdAt" >= (m.month AT TIME ZONE ${timeZone}) AT TIME ZONE 'UTC'
       AND o."createdAt" < ((m.month + interval '1 month') AT TIME ZONE ${timeZone}) AT TIME ZONE 'UTC'
      LEFT JOIN items i ON i."orderId" = o.id
      GROUP BY m.month
      ORDER BY m.month DESC`;
    return rows.map((row) => ({
      month: row.month,
      orders: Number(row.orders),
      sales: Number(row.sales),
      undelivered: Number(row.undelivered),
      refunds: Number(row.refunds),
      cost: Number(row.cost),
      itemsWithoutCost: Number(row.itemsWithoutCost),
    }));
  }

  async findLowStock(take: number): Promise<DashboardData['lowStock']> {
    const rows = await prisma.product.findMany({
      where: { status: 'Active', ...RUNNING_LOW },
      select: {
        id: true,
        name: true,
        image: true,
        stock: true,
        sizes: { where: { stock: 0 }, select: { size: true }, orderBy: { position: 'asc' } },
      },
      orderBy: [{ stock: 'asc' }, { name: 'asc' }],
      take,
    });
    return rows.map(({ sizes, ...row }) => ({
      ...row,
      soldOutSizes: sizes.map((s) => s.size),
    }));
  }

  private async withSpending(rows: CustomerRow[]): Promise<AdminCustomerEntity[]> {
    const sums = await prisma.order.groupBy({
      by: ['userId'],
      where: { userId: { in: rows.map((row) => row.id) }, ...NOT_CANCELLED },
      _sum: { total: true },
    });
    const spent = new Map(sums.map((s) => [s.userId, s._sum.total?.toNumber() ?? 0]));
    return rows.map(({ _count, ...row }) => ({
      ...row,
      orderCount: _count.orders,
      totalSpent: spent.get(row.id) ?? 0,
    }));
  }
}
