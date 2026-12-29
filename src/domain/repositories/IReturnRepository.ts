import type { PrismaTransactionClient } from '../../utils/transaction';
import type { AdminReturnEntity, ReturnReason, ReturnStatus } from '../types/return';

export interface CreateReturnData {
  orderItemId: string;
  qty: number;
  reason: ReturnReason;
  details: string | null;
  refundTo: string | null;
}

export interface ReturnUpdateData {
  status: ReturnStatus;
  reply: string | null;
  refundAmount?: number;
  costRecovered?: number;
}

export interface AdminReturnFilter {
  /** Order number, product, or the customer's name, email or phone. */
  search?: string;
  status?: ReturnStatus;
}

export interface IReturnRepository {
  /** False when a return was already asked for this item. */
  create(data: CreateReturnData): Promise<boolean>;
  findForAdmin(
    filter: AdminReturnFilter,
    options: { skip: number; take: number },
  ): Promise<AdminReturnEntity[]>;
  countForAdmin(filter: AdminReturnFilter): Promise<number>;
  findById(id: string): Promise<AdminReturnEntity | null>;
  /** Moves the return on only if it is still in one of `from`. */
  update(
    id: string,
    from: ReturnStatus[],
    data: ReturnUpdateData,
    tx: PrismaTransactionClient,
  ): Promise<boolean>;
  /** Paid back so far for the order; other refunds for it wait until this one is saved. */
  lockRefunded(orderId: string, tx: PrismaTransactionClient): Promise<number>;
}
