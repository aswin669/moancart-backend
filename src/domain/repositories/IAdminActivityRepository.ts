import type { ActivityChange, AdminActivityEntity } from '../types/admin';

export interface CreateActivityData {
  /** Null when it was done from the server's command line. */
  adminUserId: string | null;
  adminName: string;
  adminEmail: string;
  /** "<area>.<verb>", e.g. products.update. */
  action: string;
  targetId: string | null;
  /** A name people recognise. A copy, so it outlives what it names. */
  target: string;
  changes: ActivityChange[];
  ip: string | null;
}

export interface ActivityFilter {
  adminId?: string;
  /** The part of the action before the dot. */
  area?: string;
  search?: string;
}

/** Entries are only ever added: there is no way to change or delete one. */
export interface IAdminActivityRepository {
  create(data: CreateActivityData): Promise<void>;
  find(
    filter: ActivityFilter,
    options: { skip: number; take: number },
  ): Promise<AdminActivityEntity[]>;
  count(filter: ActivityFilter): Promise<number>;
}
