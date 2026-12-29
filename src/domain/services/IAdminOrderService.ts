import type { AdminOrderFilter, SupplierOrderData } from '../repositories/IAdminSalesRepository';
import type { AdminOrderEntity, Page } from '../types/admin';
import type { OrderStatus } from '../types/order';

export interface IAdminOrderService {
  list(
    input: AdminOrderFilter & { page: number; limit: number },
  ): Promise<Page<AdminOrderEntity>>;
  getByNumber(orderNumber: string): Promise<AdminOrderEntity>;
  /** Tells the customer; cancelling also returns the stock. */
  changeStatus(orderNumber: string, to: OrderStatus): Promise<AdminOrderEntity>;
  setSupplierOrder(
    orderNumber: string,
    itemId: string,
    input: SupplierOrderData,
  ): Promise<AdminOrderEntity>;
}
