import type {
  AdminOrderFilter,
  IAdminSalesRepository,
  SupplierOrderData,
} from '../../../domain/repositories/IAdminSalesRepository';
import type { INotificationRepository } from '../../../domain/repositories/INotificationRepository';
import type { IOrderRepository } from '../../../domain/repositories/IOrderRepository';
import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type { IAdminOrderService } from '../../../domain/services/IAdminOrderService';
import type { ICustomerMailer } from '../../../domain/services/ICustomerMailer';
import type { AdminOrderEntity, Page } from '../../../domain/types/admin';
import type { OrderStatus, TrackingData } from '../../../domain/types/order';
import { ConflictError, NotFoundError } from '../../../utils/errors';
import { NEXT_STATUSES, returnOrderStock } from '../../../utils/orderStatus';
import { runTransaction } from '../../../utils/transaction';

/** What the customer is told. New orders are announced when they are placed. */
const MESSAGES: Record<Exclude<OrderStatus, 'PENDING'>, { title: string; text: string }> = {
  CONFIRMED: { title: 'Order confirmed', text: 'is confirmed and being prepared.' },
  SHIPPED: { title: 'Order shipped', text: 'is on its way to you.' },
  DELIVERED: { title: 'Order delivered', text: 'has been delivered.' },
  CANCELLED: { title: 'Order cancelled', text: 'has been cancelled.' },
};

export class AdminOrderService implements IAdminOrderService {
  constructor(
    private readonly salesRepo: IAdminSalesRepository,
    private readonly orderRepo: IOrderRepository,
    private readonly productRepo: IProductRepository,
    private readonly notificationRepo: INotificationRepository,
    private readonly mailer: ICustomerMailer,
  ) {}

  async list(
    input: AdminOrderFilter & { page: number; limit: number },
  ): Promise<Page<AdminOrderEntity>> {
    const { page, limit, ...filter } = input;
    const [items, total] = await Promise.all([
      this.salesRepo.findOrders(filter, { skip: (page - 1) * limit, take: limit }),
      this.salesRepo.countOrders(filter),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async getByNumber(orderNumber: string): Promise<AdminOrderEntity> {
    const order = await this.salesRepo.findOrderByNumber(orderNumber);
    if (!order) throw new NotFoundError('Order not found');
    return order;
  }

  async setSupplierOrder(
    orderNumber: string,
    itemId: string,
    input: SupplierOrderData,
  ): Promise<AdminOrderEntity> {
    if (!(await this.salesRepo.setSupplierOrder(orderNumber, itemId, input))) {
      throw new NotFoundError('Order item not found');
    }
    return this.getByNumber(orderNumber);
  }

  async setTracking(orderNumber: string, input: TrackingData): Promise<AdminOrderEntity> {
    const before = await this.getByNumber(orderNumber);
    await this.salesRepo.setTracking(orderNumber, input);
    const order = await this.getByNumber(orderNumber);
    const isNew = input.trackingNumber && input.trackingNumber !== before.trackingNumber;
    if (isNew && order.status === 'SHIPPED') {
      await this.notificationRepo.create({
        userId: order.customer.id,
        title: 'Follow your parcel',
        body: `The tracking number of your order ${orderNumber} is ${input.trackingNumber}.`,
        link: `/orders/${orderNumber}`,
      });
      this.mailer.orderUpdate(order.customer, order);
    }
    return order;
  }

  async changeStatus(orderNumber: string, to: OrderStatus): Promise<AdminOrderEntity> {
    const order = await this.getByNumber(orderNumber);
    const from = (Object.keys(NEXT_STATUSES) as OrderStatus[]).filter((status) =>
      NEXT_STATUSES[status].includes(to),
    );

    await runTransaction(async (tx) => {
      // Checked again while saving: the customer may cancel at the same moment.
      const changed =
        to !== 'PENDING' && (await this.orderRepo.changeStatus(order.id, from, to, tx));
      if (!changed) {
        throw new ConflictError(
          'This order has already moved on. Reload the page to see where it is.',
        );
      }
      if (to === 'CANCELLED') await returnOrderStock(this.productRepo, order, tx);

      const message = MESSAGES[to];
      await this.notificationRepo.create(
        {
          userId: order.customer.id,
          title: message.title,
          body: `Your order ${orderNumber} ${message.text}`,
          link: `/orders/${orderNumber}`,
        },
        tx,
      );
    });
    const changed = await this.getByNumber(orderNumber);
    this.mailer.orderUpdate(changed.customer, { ...changed, status: to });
    return changed;
  }
}
