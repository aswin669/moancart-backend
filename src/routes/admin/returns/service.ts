import type { INotificationRepository } from '../../../domain/repositories/INotificationRepository';
import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type {
  AdminReturnFilter,
  IReturnRepository,
} from '../../../domain/repositories/IReturnRepository';
import type {
  IAdminReturnService,
  ReturnDecision,
} from '../../../domain/services/IAdminReturnService';
import type { ICustomerMailer } from '../../../domain/services/ICustomerMailer';
import type { Page } from '../../../domain/types/admin';
import type { AdminReturnEntity, ReturnStatus } from '../../../domain/types/return';
import { BadRequestError, ConflictError, NotFoundError } from '../../../utils/errors';
import { formatMoney } from '../../../utils/money';
import { roundMoney } from '../../../utils/pricing';
import { NEXT_RETURN_STATUSES } from '../../../utils/returnStatus';
import { runTransaction } from '../../../utils/transaction';

function messageFor(decision: ReturnDecision, name: string): { title: string; text: string } {
  switch (decision.status) {
    case 'APPROVED':
      return { title: 'Return accepted', text: `Your return of ${name} is accepted.` };
    case 'REJECTED':
      return { title: 'Return not accepted', text: `We could not accept your return of ${name}.` };
    case 'COMPLETED':
      return {
        title: 'Return completed',
        text: `Your return of ${name} is completed. Refund: ${formatMoney(decision.refundAmount)}.`,
      };
  }
}

export class AdminReturnService implements IAdminReturnService {
  constructor(
    private readonly returnRepo: IReturnRepository,
    private readonly productRepo: IProductRepository,
    private readonly notificationRepo: INotificationRepository,
    private readonly mailer: ICustomerMailer,
  ) {}

  async list(
    input: AdminReturnFilter & { page: number; limit: number },
  ): Promise<Page<AdminReturnEntity>> {
    const { page, limit, ...filter } = input;
    const [items, total] = await Promise.all([
      this.returnRepo.findForAdmin(filter, { skip: (page - 1) * limit, take: limit }),
      this.returnRepo.countForAdmin(filter),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async getById(id: string): Promise<AdminReturnEntity> {
    const found = await this.returnRepo.findById(id);
    if (!found) throw new NotFoundError('Return not found');
    return found;
  }

  async decide(id: string, decision: ReturnDecision): Promise<AdminReturnEntity> {
    const { item, order, customer, qty } = await this.getById(id);
    const from = (Object.keys(NEXT_RETURN_STATUSES) as ReturnStatus[]).filter((status) =>
      NEXT_RETURN_STATUSES[status].includes(decision.status),
    );
    const { title, text } = messageFor(decision, item.name);
    const body = decision.reply ? `${text} ${decision.reply}` : text;
    const link = `/orders/${order.orderNumber}`;

    await runTransaction(async (tx) => {
      if (decision.status === 'COMPLETED') {
        const refunded = await this.returnRepo.lockRefunded(order.id, tx);
        const left = roundMoney(order.total - refunded);
        if (decision.refundAmount > left) {
          throw new BadRequestError(`At most ${formatMoney(left)} can be refunded for this order`);
        }
      }
      const { status, reply } = decision;
      const data =
        decision.status === 'COMPLETED'
          ? {
              status,
              reply,
              refundAmount: decision.refundAmount,
              costRecovered: decision.costRecovered,
            }
          : { status, reply };
      if (!(await this.returnRepo.update(id, from, data, tx))) {
        throw new ConflictError(
          'This return has already moved on. Reload the page to see where it is.',
        );
      }
      if (decision.status === 'COMPLETED' && decision.restock && item.productId) {
        await this.productRepo.returnStock(item.productId, item.size, qty, tx);
      }
      await this.notificationRepo.create({ userId: customer.id, title, body, link }, tx);
    });
    this.mailer.message(customer, {
      subject: `${title} (${order.orderNumber})`,
      text: body,
      button: { label: 'See your order', path: link },
    });
    return this.getById(id);
  }
}
