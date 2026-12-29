import type { PrismaTransactionClient } from '../../utils/transaction';
import type { OrderEntity, OrderStatus, ShippingAddress } from '../types/order';

export interface CreateOrderData {
  orderNumber: string;
  userId: string;
  subtotal: number;
  discount: number;
  couponId: string | null;
  couponCode: string | null;
  shippingFee: number;
  total: number;
  address: ShippingAddress;
  items: Array<{
    productId: string;
    name: string;
    slug: string;
    image: string;
    size: string | null;
    unitPrice: number;
    qty: number;
  }>;
}

export interface IOrderRepository {
  create(data: CreateOrderData, tx: PrismaTransactionClient): Promise<OrderEntity>;
  findByUser(userId: string): Promise<OrderEntity[]>;
  findByNumber(
    userId: string,
    orderNumber: string,
    tx?: PrismaTransactionClient,
  ): Promise<OrderEntity | null>;
  /** Moves the order on only if it is still in one of `from`. */
  changeStatus(
    id: string,
    from: OrderStatus[],
    to: OrderStatus,
    tx: PrismaTransactionClient,
  ): Promise<boolean>;
}
