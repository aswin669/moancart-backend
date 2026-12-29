import type { AdminReturnFilter } from '../repositories/IReturnRepository';
import type { Page } from '../types/admin';
import type { AdminReturnEntity } from '../types/return';

export type ReturnDecision =
  | { status: 'APPROVED' | 'REJECTED'; reply: string | null }
  | {
      status: 'COMPLETED';
      reply: string | null;
      refundAmount: number;
      costRecovered: number;
      /** Put the pieces back into the shop's stock. */
      restock: boolean;
    };

export interface IAdminReturnService {
  list(
    input: AdminReturnFilter & { page: number; limit: number },
  ): Promise<Page<AdminReturnEntity>>;
  getById(id: string): Promise<AdminReturnEntity>;
  /** Tells the customer. No money is moved: staff pay the refund themselves. */
  decide(id: string, decision: ReturnDecision): Promise<AdminReturnEntity>;
}
