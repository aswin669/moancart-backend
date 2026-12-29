import type { BannerEntity } from '../types/catalog';

export interface IBannerRepository {
  findActive(): Promise<BannerEntity[]>;
}
