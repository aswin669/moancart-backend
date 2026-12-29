import type { IStoreSettingsRepository } from '../../../domain/repositories/IStoreSettingsRepository';
import type { IStoreService } from '../../../domain/services/IStoreService';
import type { PublicStoreEntity, StoreSettingsEntity } from '../../../domain/types/store';
import { shippingTerms } from '../../../utils/pricing';

export class StoreService implements IStoreService {
  constructor(private readonly settingsRepo: IStoreSettingsRepository) {}

  async getPublic(): Promise<PublicStoreEntity | null> {
    const settings = await this.settingsRepo.find();
    return settings && { ...settings, ...shippingTerms() };
  }

  async get(): Promise<StoreSettingsEntity | null> {
    return this.settingsRepo.find();
  }

  async save(input: StoreSettingsEntity): Promise<StoreSettingsEntity> {
    return this.settingsRepo.save(input);
  }
}
