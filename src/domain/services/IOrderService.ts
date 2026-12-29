import type { OrderDetailEntity, OrderEntity, ShippingAddress } from '../types/order';
import type { ReturnReason } from '../types/return';

export interface PlaceOrderInput {
  address: ShippingAddress;
  /** The total the customer saw; a different one is refused. */
  expectedTotal: number;
}

export interface RequestReturnInput {
  itemId: string;
  qty: number;
  reason: ReturnReason;
  details: string | null;
  refundTo: string | null;
}

export interface IOrderService {
  place(userId: string, input: PlaceOrderInput): Promise<OrderEntity>;
  list(userId: string): Promise<OrderEntity[]>;
  getByNumber(userId: string, orderNumber: string): Promise<OrderDetailEntity>;
  cancel(userId: string, orderNumber: string): Promise<OrderDetailEntity>;
  requestReturn(
    userId: string,
    orderNumber: string,
    input: RequestReturnInput,
  ): Promise<OrderDetailEntity>;
}
