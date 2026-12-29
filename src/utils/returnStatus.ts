import type { ReturnStatus } from '../domain/types/return';

/** An accepted return can still be refused: it never arrived, or came back damaged. */
export const NEXT_RETURN_STATUSES: Record<ReturnStatus, ReturnStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['COMPLETED', 'REJECTED'],
  REJECTED: [],
  COMPLETED: [],
};

const DAY = 24 * 60 * 60 * 1000;

/** Until when a return can be asked for. */
export function returnDeadline(deliveredAt: Date, returnDays: number): Date {
  return new Date(deliveredAt.getTime() + returnDays * DAY);
}
