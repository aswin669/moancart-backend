import { z } from 'zod';

import { optionalText, pageQuery } from '../../../utils/validation';

export const adminReturnListQuerySchema = z.object({
  ...pageQuery,
  status: z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED']).optional(),
});

const amount = z
  .number({ message: 'Enter the amount' })
  .min(0, 'The amount cannot be negative')
  .max(9_999_999, 'This amount is too high')
  .multipleOf(0.01, 'Amounts have at most two decimals');

const reply = optionalText(500);

export const returnDecisionBodySchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('APPROVED'), reply }),
  z.object({ status: z.literal('REJECTED'), reply }),
  z.object({
    status: z.literal('COMPLETED'),
    reply,
    refundAmount: amount,
    costRecovered: amount,
    restock: z.boolean(),
  }),
]);
