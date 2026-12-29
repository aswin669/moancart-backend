import type { PublicStoreEntity, StoreSettingsEntity } from '../types/store';

export interface IStoreService {
  /** Null until the owner has filled in the store's details. */
  getPublic(): Promise<PublicStoreEntity | null>;
  get(): Promise<StoreSettingsEntity | null>;
  save(input: StoreSettingsEntity): Promise<StoreSettingsEntity>;
}
