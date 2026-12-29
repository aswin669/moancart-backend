import type { OrderEntity } from '../types/order';

export interface MailRecipient {
  name: string;
  email: string;
}

/**
 * Emails to customers. They go out in the background: a mail server that is
 * slow or down must not hold up an order.
 */
export interface ICustomerMailer {
  passwordReset(to: MailRecipient, rawToken: string): void;
  /** Told for every status, PENDING being a new order. */
  orderUpdate(to: MailRecipient, order: OrderEntity): void;
}
