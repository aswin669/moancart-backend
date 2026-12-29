import type { MonthlyProfit } from '../types/admin';

export interface IAdminReportService {
  /** Newest month first. */
  profit(months: number): Promise<MonthlyProfit[]>;
}
