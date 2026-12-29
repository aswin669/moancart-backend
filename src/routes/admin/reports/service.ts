import type { IAdminSalesRepository } from '../../../domain/repositories/IAdminSalesRepository';
import type { IAdminReportService } from '../../../domain/services/IAdminReportService';
import type { MonthlyProfit } from '../../../domain/types/admin';
import { roundMoney } from '../../../utils/pricing';

export class AdminReportService implements IAdminReportService {
  constructor(
    private readonly salesRepo: IAdminSalesRepository,
    private readonly timeZone: string,
  ) {}

  async profit(months: number): Promise<MonthlyProfit[]> {
    const rows = await this.salesRepo.monthlyTotals(months, this.timeZone);
    return rows.map((row) => ({
      ...row,
      profit: roundMoney(row.sales - row.refunds - row.cost),
    }));
  }
}
