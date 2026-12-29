import type { AdminRole } from '../domain/types/admin';

export type PermissionArea =
  | 'dashboard'
  | 'orders'
  | 'customers'
  | 'catalog'
  | 'marketing'
  | 'store'
  | 'team'
  | 'activity';

export type Permission = `${PermissionArea}.${'read' | 'write'}`;

const both = (area: PermissionArea): Permission[] => [`${area}.read`, `${area}.write`];

/** What each role may do. The website gets this list and hides the rest. */
export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  OWNER: [
    'dashboard.read',
    ...both('orders'),
    ...both('customers'),
    ...both('catalog'),
    ...both('marketing'),
    ...both('store'),
    ...both('team'),
    'activity.read',
  ],
  MANAGER: [
    'dashboard.read',
    ...both('orders'),
    ...both('customers'),
    ...both('catalog'),
    ...both('marketing'),
    ...both('store'),
  ],
  ORDERS: [...both('orders'), 'customers.read'],
  CATALOG: [...both('catalog'), ...both('marketing')],
};
