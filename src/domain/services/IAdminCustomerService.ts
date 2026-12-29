import type { AdminCustomerFilter } from '../repositories/IAdminSalesRepository';
import type { AdminCustomerEntity, Page } from '../types/admin';

export interface IAdminCustomerService {
  list(
    input: AdminCustomerFilter & { page: number; limit: number },
  ): Promise<Page<AdminCustomerEntity>>;
  setStatus(id: string, status: 'ACTIVE' | 'BLOCKED'): Promise<AdminCustomerEntity>;
}
