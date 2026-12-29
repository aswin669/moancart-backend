import type { StoreSettingsEntity } from '../types/store';

export interface IStoreSettingsRepository {
  /** Null until the owner has filled them in. */
  find(): Promise<StoreSettingsEntity | null>;
  save(data: StoreSettingsEntity): Promise<StoreSettingsEntity>;
}
