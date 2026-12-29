import type { IBannerRepository } from '../../../domain/repositories/IBannerRepository';
import type { ICategoryRepository } from '../../../domain/repositories/ICategoryRepository';
import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type { IStorefrontHomeService } from '../../../domain/services/IStorefrontHomeService';
import type { HomeData } from '../../../domain/types/catalog';

const DEALS = 6;
const FEATURED = 10;
const NEW_ARRIVALS = 10;

export class StorefrontHomeService implements IStorefrontHomeService {
  constructor(
    private readonly bannerRepo: IBannerRepository,
    private readonly categoryRepo: ICategoryRepository,
    private readonly productRepo: IProductRepository,
  ) {}

  async getHome(): Promise<HomeData> {
    const [banners, categories, deals, featured, newArrivals] = await Promise.all([
      this.bannerRepo.findActive(),
      this.categoryRepo.findActive(),
      this.productRepo.findMany(
        { isDeal: true, onSale: true, inStock: true },
        { take: DEALS },
      ),
      this.productRepo.findMany({ isFeatured: true, inStock: true }, { take: FEATURED }),
      this.productRepo.findMany({ inStock: true }, { sort: 'newest', take: NEW_ARRIVALS }),
    ]);
    return { banners, categories, deals, featured, newArrivals };
  }
}
