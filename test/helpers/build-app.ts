import type { FastifyInstance } from 'fastify';

import type { MailMessage } from '../../src/domain/services/IMailService';
import { buildApp } from '../../src/app';

export type TestApp = FastifyInstance;

/** Emails the app wanted to send, newest last. Nothing leaves the computer. */
export const sentMail: MailMessage[] = [];

export async function buildTestApp(): Promise<TestApp> {
  const app = await buildApp({
    mailService: { send: async (message) => void sentMail.push(message) },
  });
  await app.ready();
  return app;
}
