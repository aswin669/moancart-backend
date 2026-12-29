import type {
  BannerData,
  IAdminCatalogRepository,
} from '../../../domain/repositories/IAdminCatalogRepository';
import type { IAdminBannerService } from '../../../domain/services/IAdminBannerService';
import type { AdminBannerEntity } from '../../../domain/types/admin';
import { NotFoundError } from '../../../utils/errors';

export class AdminBannerService implements IAdminBannerService {
  constructor(private readonly catalogRepo: IAdminCatalogRepository) {}

  async list(): Promise<AdminBannerEntity[]> {
    return this.catalogRepo.findBanners();
  }

  async getById(id: string): Promise<AdminBannerEntity> {
    const banner = await this.catalogRepo.findBannerById(id);
    if (!banner) throw new NotFoundError('Banner not found');
    return banner;
  }

  async create(input: BannerData): Promise<AdminBannerEntity> {
    return this.catalogRepo.createBanner(input);
  }

  async update(id: string, input: Partial<BannerData>): Promise<AdminBannerEntity> {
    const updated = await this.catalogRepo.updateBanner(id, input);
    if (!updated) throw new NotFoundError('Banner not found');
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.catalogRepo.deleteBanner(id))) {
      throw new NotFoundError('Banner not found');
    }
  }
}
