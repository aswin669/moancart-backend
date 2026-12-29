import type { OrderEntity, ShippingAddress } from '../types/order';

export interface PlaceOrderInput {
  address: ShippingAddress;
  /** The total the customer saw; a different one is refused. */
  expectedTotal: number;
}

export interface IOrderService {
  place(userId: string, input: PlaceOrderInput): Promise<OrderEntity>;
  list(userId: string): Promise<OrderEntity[]>;
  getByNumber(userId: string, orderNumber: string): Promise<OrderEntity>;
  cancel(userId: string, orderNumber: string): Promise<OrderEntity>;
}
