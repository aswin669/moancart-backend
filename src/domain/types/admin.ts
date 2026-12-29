import type { Permission } from '../../utils/permissions';
import type { ProductEntity } from './catalog';
import type { OrderEntity, OrderItemEntity, OrderStatus } from './order';

export type AdminRole = 'OWNER' | 'MANAGER' | 'ORDERS' | 'CATALOG';

export interface AdminEntity {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: AdminRole;
  isActive: boolean;
}

export type SafeAdmin = Pick<AdminEntity, 'id' | 'email' | 'name' | 'role'> & {
  permissions: Permission[];
};

export type TeamMember = Omit<AdminEntity, 'passwordHash'> & { createdAt: Date };

export interface ActivityChange {
  field: string;
  from: string;
  to: string;
}

export interface AdminActivityEntity {
  id: string;
  adminUserId: string | null;
  adminName: string;
  adminEmail: string;
  action: string;
  targetId: string | null;
  target: string;
  changes: ActivityChange[];
  ip: string | null;
  createdAt: Date;
}

export type ProductStatus = 'Active' | 'Draft' | 'Archived';
export type CategoryStatus = 'Active' | 'Inactive';

export interface AdminProductEntity extends ProductEntity {
  status: ProductStatus;
  /** Where the store buys it when it is ordered, and for how much. */
  supplierUrl: string | null;
  costPrice: number | null;
}

export interface AdminCategoryEntity {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  description: string | null;
  status: CategoryStatus;
  sortOrder: number;
  /** Products of every status. */
  productCount: number;
}

export interface AdminBannerEntity {
  id: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  ctaLabel: string;
  ctaLink: string;
  image: string;
  isActive: boolean;
  sortOrder: number;
}

export interface AdminOrderItemEntity extends OrderItemEntity {
  supplierUrl: string | null;
  /** For one piece. */
  costPrice: number | null;
  supplierOrderNumber: string | null;
}

export interface AdminOrderEntity extends OrderEntity {
  items: AdminOrderItemEntity[];
  customer: { id: string; name: string; email: string };
  /** Where the order may go from here. */
  nextStatuses: OrderStatus[];
}

export interface AdminCustomerEntity {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: 'ACTIVE' | 'BLOCKED';
  orderCount: number;
  /** Total of orders that were not cancelled. */
  totalSpent: number;
  createdAt: Date;
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DailySales {
  /** YYYY-MM-DD in the store's time zone. */
  date: string;
  orders: number;
  sales: number;
}

export interface MonthlyTotals {
  /** YYYY-MM in the store's time zone; orders count in the month they were placed. */
  month: string;
  orders: number;
  /** With delivery charges and after coupons; cancelled orders are left out. */
  sales: number;
  /** The part of `sales` that has not been delivered yet. */
  undelivered: number;
  refunds: number;
  /** What the pieces cost the store, less what it got back for returns. */
  cost: number;
  /** Order lines whose cost is not known, so `cost` is too low. */
  itemsWithoutCost: number;
}

export interface MonthlyProfit extends MonthlyTotals {
  profit: number;
}

export interface DashboardData {
  /** Sales and orders leave out cancelled orders. */
  today: { orders: number; sales: number };
  last30Days: { orders: number; sales: number };
  pendingOrders: number;
  /** Returns waiting for an answer. */
  openReturns: number;
  customers: number;
  daily: DailySales[];
  lowStock: Array<{
    id: string;
    name: string;
    image: string;
    stock: number;
    soldOutSizes: string[];
  }>;
  recentOrders: AdminOrderEntity[];
}
