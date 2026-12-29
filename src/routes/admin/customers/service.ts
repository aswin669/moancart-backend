import type {
  AdminCustomerFilter,
  IAdminSalesRepository,
} from '../../../domain/repositories/IAdminSalesRepository';
import type { IAdminCustomerService } from '../../../domain/services/IAdminCustomerService';
import type { AdminCustomerEntity, Page } from '../../../domain/types/admin';
import { NotFoundError } from '../../../utils/errors';

export class AdminCustomerService implements IAdminCustomerService {
  constructor(private readonly salesRepo: IAdminSalesRepository) {}

  async list(
    input: AdminCustomerFilter & { page: number; limit: number },
  ): Promise<Page<AdminCustomerEntity>> {
    const { page, limit, ...filter } = input;
    const [items, total] = await Promise.all([
      this.salesRepo.findCustomers(filter, { skip: (page - 1) * limit, take: limit }),
      this.salesRepo.countCustomers(filter),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  /** A blocked customer is signed out at once and cannot sign in or order. */
  async setStatus(id: string, status: 'ACTIVE' | 'BLOCKED'): Promise<AdminCustomerEntity> {
    const customer = await this.salesRepo.setCustomerStatus(id, status);
    if (!customer) throw new NotFoundError('Customer not found');
    return customer;
  }
}
