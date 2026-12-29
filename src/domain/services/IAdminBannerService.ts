import type { BannerData } from '../repositories/IAdminCatalogRepository';
import type { AdminBannerEntity } from '../types/admin';

export interface IAdminBannerService {
  list(): Promise<AdminBannerEntity[]>;
  getById(id: string): Promise<AdminBannerEntity>;
  create(input: BannerData): Promise<AdminBannerEntity>;
  update(id: string, input: Partial<BannerData>): Promise<AdminBannerEntity>;
  delete(id: string): Promise<void>;
}
