import type { Prisma } from '@prisma/client';

import type { IStoreSettingsRepository } from '../../domain/repositories/IStoreSettingsRepository';
import type { StoreSettingsEntity } from '../../domain/types/store';
import { prisma } from '../prisma';

const FIELDS = {
  businessName: true,
  address: true,
  phone: true,
  email: true,
  supportHours: true,
  grievanceOfficer: true,
  deliveryTime: true,
  returnDays: true,
  refundDays: true,
} satisfies Prisma.StoreSettingsSelect;

/** The table holds a single row. */
const ROW = { id: 1 };

export class StoreSettingsRepository implements IStoreSettingsRepository {
  async find(): Promise<StoreSettingsEntity | null> {
    return prisma.storeSettings.findUnique({ where: ROW, select: FIELDS });
  }

  async save(data: StoreSettingsEntity): Promise<StoreSettingsEntity> {
    return prisma.storeSettings.upsert({
      where: ROW,
      create: { ...ROW, ...data },
      update: data,
      select: FIELDS,
    });
  }
}
