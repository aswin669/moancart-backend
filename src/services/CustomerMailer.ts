import type {
  ICustomerMailer,
  MailContent,
  MailRecipient,
} from '../domain/services/ICustomerMailer';
import type { IMailService } from '../domain/services/IMailService';
import type { OrderEntity, OrderStatus } from '../domain/types/order';
import { formatMoney } from '../utils/money';

const ORDER_TEXT: Record<OrderStatus, { subject: string; text: string }> = {
  PENDING: {
    subject: 'We have received your order',
    text: 'Thank you! We have received your order and will confirm it soon.',
  },
  CONFIRMED: {
    subject: 'Your order is confirmed',
    text: 'Your order is confirmed and being prepared.',
  },
  SHIPPED: { subject: 'Your order is on its way', text: 'Your order is on its way to you.' },
  DELIVERED: {
    subject: 'Your order has been delivered',
    text: 'Your order has been delivered. We hope you like it!',
  },
  CANCELLED: {
    subject: 'Your order has been cancelled',
    text: 'Your order has been cancelled. Nothing has to be paid.',
  },
};

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  };
  return value.replace(/[&<>"]/g, (char) => entities[char]);
}

export class CustomerMailer implements ICustomerMailer {
  constructor(
    private readonly mail: IMailService | null,
    private readonly onError: (err: unknown) => void,
    private readonly store: { name: string; siteUrl: string; currency: string },
  ) {}

  private money(amount: number): string {
    return formatMoney(amount, this.store.currency);
  }

  passwordReset(to: MailRecipient, rawToken: string): void {
    this.send(to, {
      subject: 'Choose a new password',
      text: 'You asked for a new password. The button below works once, for one hour. If this was not you, ignore this email: your password stays as it is.',
      // After the #, so the token is never sent to a server or kept in its logs.
      button: { label: 'Choose a new password', path: `/reset-password#${rawToken}` },
    });
  }

  orderUpdate(to: MailRecipient, order: OrderEntity): void {
    const { subject, text } = ORDER_TEXT[order.status];
    this.send(to, {
      subject: `${subject} (${order.orderNumber})`,
      text,
      rows: [
        ...order.items.map((item): [string, string] => [
          `${item.qty} × ${item.name}${item.size ? `, size ${item.size}` : ''}`,
          this.money(item.unitPrice * item.qty),
        ]),
        ...(order.discount
          ? [[`Coupon ${order.couponCode}`, `-${this.money(order.discount)}`] as [string, string]]
          : []),
        ['Delivery', order.shippingFee ? this.money(order.shippingFee) : 'Free'],
        ['Total, cash on delivery', this.money(order.total)],
        ...(order.status === 'SHIPPED' && order.trackingNumber
          ? [
              [
                'Tracking number',
                [order.courier, order.trackingNumber].filter(Boolean).join(' '),
              ] as [string, string],
            ]
          : []),
      ],
      button: { label: 'See your order', path: `/orders/${order.orderNumber}` },
    });
  }

  message(to: MailRecipient, content: MailContent): void {
    this.send(to, content);
  }

  private send(
    to: MailRecipient,
    content: MailContent & { rows?: Array<[string, string]> },
  ): void {
    if (!this.mail) return;
    const { subject, button, rows = [] } = content;
    const link = `${this.store.siteUrl}${button.path}`;
    const greeting = `Hello ${to.name},`;

    const text = [
      greeting,
      content.text,
      ...(rows.length ? [rows.map(([label, value]) => `${label}: ${value}`).join('\n')] : []),
      `${button.label}: ${link}`,
      this.store.name,
    ].join('\n\n');

    const table = rows
      .map(
        ([label, value]) =>
          `<tr><td style="padding:8px 0;border-bottom:1px solid #e3eaef">${escapeHtml(label)}</td><td style="padding:8px 0;border-bottom:1px solid #e3eaef;text-align:right;white-space:nowrap">${escapeHtml(value)}</td></tr>`,
      )
      .join('');
    const html = `<!doctype html><html lang="en"><body style="margin:0;background:#e4f5ff;padding:24px;font-family:Arial,sans-serif;color:#1d2a35"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;font-size:15px;line-height:1.5"><p style="margin:0 0 20px;font-size:18px;font-weight:bold;color:#004574">${escapeHtml(this.store.name)}</p><p>${escapeHtml(greeting)}</p><p>${escapeHtml(content.text)}</p>${table ? `<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">${table}</table>` : ''}<p style="margin:24px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#004574;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">${escapeHtml(button.label)}</a></p></div></body></html>`;

    this.mail.send({ to: to.email, subject, text, html }).catch(this.onError);
  }
}
