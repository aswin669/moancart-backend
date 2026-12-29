import nodemailer, { type Transporter } from 'nodemailer';

import type { IMailService, MailMessage } from '../domain/services/IMailService';

export class SmtpMailService implements IMailService {
  private readonly transporter: Transporter;

  constructor(
    options: { host: string; port: number; secure: boolean; user: string; pass: string },
    private readonly from: { name: string; address: string },
  ) {
    const { user, pass, ...server } = options;
    this.transporter = nodemailer.createTransport({
      ...server,
      // Port 587 starts unencrypted; never send the password that way.
      requireTLS: !server.secure,
      auth: { user, pass },
      connectionTimeout: 15_000,
      socketTimeout: 30_000,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}

/** Null when SMTP_HOST is empty: the shop then works without emails. */
export function mailServiceFromEnv(): IMailService | null {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM } =
    process.env;
  if (!SMTP_HOST) return null;
  return new SmtpMailService(
    {
      host: SMTP_HOST,
      port: Number(SMTP_PORT || 587),
      secure: SMTP_SECURE === 'true',
      user: SMTP_USER ?? '',
      pass: SMTP_PASS ?? '',
    },
    {
      name: process.env.STORE_NAME || 'MoanCart',
      address: SMTP_FROM || SMTP_USER || '',
    },
  );
}
