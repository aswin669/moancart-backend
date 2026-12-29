import type { IAdminSalesRepository } from '../../../domain/repositories/IAdminSalesRepository';
import type { IReturnRepository } from '../../../domain/repositories/IReturnRepository';
import type { IAdminDashboardService } from '../../../domain/services/IAdminDashboardService';
import type { DashboardData } from '../../../domain/types/admin';
import { roundMoney } from '../../../utils/pricing';

const DAYS = 30;

export class AdminDashboardService implements IAdminDashboardService {
  constructor(
    private readonly salesRepo: IAdminSalesRepository,
    private readonly returnRepo: IReturnRepository,
    private readonly timeZone: string,
  ) {}

  async get(): Promise<DashboardData> {
    const [daily, pendingOrders, openReturns, customers, lowStock, recentOrders] = await Promise.all([
      this.salesRepo.dailySales(DAYS, this.timeZone),
      this.salesRepo.countOrders({ status: 'PENDING' }),
      this.returnRepo.countForAdmin({ status: 'REQUESTED' }),
      this.salesRepo.countCustomers({}),
      this.salesRepo.findLowStock(6),
      this.salesRepo.findOrders({}, { skip: 0, take: 6 }),
    ]);
    const { orders, sales } = daily[daily.length - 1];
    return {
      today: { orders, sales },
      last30Days: {
        orders: daily.reduce((sum, d) => sum + d.orders, 0),
        sales: roundMoney(daily.reduce((sum, d) => sum + d.sales, 0)),
      },
      pendingOrders,
      openReturns,
      customers,
      daily,
      lowStock,
      recentOrders,
    };
  }
}
