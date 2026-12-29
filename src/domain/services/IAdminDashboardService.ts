import type { DashboardData } from '../types/admin';

export interface IAdminDashboardService {
  get(): Promise<DashboardData>;
}
