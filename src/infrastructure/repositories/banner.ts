import type { IBannerRepository } from '../../domain/repositories/IBannerRepository';
import type { BannerEntity } from '../../domain/types/catalog';
import { prisma } from '../prisma';

export class BannerRepository implements IBannerRepository {
  async findActive(): Promise<BannerEntity[]> {
    return prisma.banner.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        eyebrow: true,
        title: true,
        subtitle: true,
        ctaLabel: true,
        ctaLink: true,
        image: true,
      },
    });
  }
}
