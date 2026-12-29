import type {
  AdminCustomerEntity,
  AdminOrderEntity,
  DailySales,
  DashboardData,
} from '../types/admin';
import type { OrderStatus } from '../types/order';

export interface AdminOrderFilter {
  /** Order number, or the customer's name, email or phone. */
  search?: string;
  status?: OrderStatus;
}

export interface AdminCustomerFilter {
  search?: string;
  status?: 'ACTIVE' | 'BLOCKED';
}

export interface IAdminSalesRepository {
  findOrders(
    filter: AdminOrderFilter,
    options: { skip: number; take: number },
  ): Promise<AdminOrderEntity[]>;
  countOrders(filter: AdminOrderFilter): Promise<number>;
  findOrderByNumber(orderNumber: string): Promise<AdminOrderEntity | null>;
  findCustomers(
    filter: AdminCustomerFilter,
    options: { skip: number; take: number },
  ): Promise<AdminCustomerEntity[]>;
  countCustomers(filter: AdminCustomerFilter): Promise<number>;
  /** Null when there is no such customer. */
  setCustomerStatus(
    id: string,
    status: 'ACTIVE' | 'BLOCKED',
  ): Promise<AdminCustomerEntity | null>;
  /** One entry per day, oldest first, ending today; days without orders are 0. */
  dailySales(days: number, timeZone: string): Promise<DailySales[]>;
  findLowStock(threshold: number, take: number): Promise<DashboardData['lowStock']>;
}
