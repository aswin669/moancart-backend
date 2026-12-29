import type {
  AdminCustomerEntity,
  AdminOrderEntity,
  DailySales,
  DashboardData,
  MonthlyTotals,
} from '../types/admin';
import type { OrderStatus, TrackingData } from '../types/order';

export interface AdminOrderFilter {
  /** Order number, or the customer's name, email or phone. */
  search?: string;
  status?: OrderStatus;
}

export interface AdminCustomerFilter {
  search?: string;
  status?: 'ACTIVE' | 'BLOCKED';
}

/** The order placed with the supplier for one item. */
export interface SupplierOrderData {
  supplierOrderNumber: string | null;
  costPrice: number | null;
}

export interface IAdminSalesRepository {
  findOrders(
    filter: AdminOrderFilter,
    options: { skip: number; take: number },
  ): Promise<AdminOrderEntity[]>;
  countOrders(filter: AdminOrderFilter): Promise<number>;
  /** False when the order has no such item. */
  setSupplierOrder(
    orderNumber: string,
    itemId: string,
    data: SupplierOrderData,
  ): Promise<boolean>;
  setTracking(orderNumber: string, data: TrackingData): Promise<void>;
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
  /** One entry per month, newest first; months without orders are 0. */
  monthlyTotals(months: number, timeZone: string): Promise<MonthlyTotals[]>;
  findLowStock(take: number): Promise<DashboardData['lowStock']>;
}
