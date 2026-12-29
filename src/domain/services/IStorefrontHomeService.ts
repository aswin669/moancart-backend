import type { HomeData } from '../types/catalog';

export interface IStorefrontHomeService {
  getHome(): Promise<HomeData>;
}
