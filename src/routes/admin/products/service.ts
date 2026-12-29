import crypto from 'crypto';

import type {
  AdminProductFilter,
  IAdminCatalogRepository,
} from '../../../domain/repositories/IAdminCatalogRepository';
import type {
  CreateProductInput,
  IAdminProductService,
  UpdateProductInput,
} from '../../../domain/services/IAdminProductService';
import type { AdminProductEntity, Page } from '../../../domain/types/admin';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../../utils/errors';
import { uniqueSlug } from '../../../utils/slug';
import { totalStock } from '../../../utils/stock';

function rethrow(err: { code?: string; meta?: { target?: unknown } }): never {
  if (err.code === 'P2002') {
    throw new ConflictError(
      String(err.meta?.target).includes('sku')
        ? 'Another product already has this SKU'
        : 'Another product has just taken this name. Please save again.',
    );
  }
  if (err.code === 'P2003') throw new BadRequestError('Choose a category');
  throw err;
}

export class AdminProductService implements IAdminProductService {
  constructor(private readonly catalogRepo: IAdminCatalogRepository) {}

  async list(
    input: AdminProductFilter & { page: number; limit: number },
  ): Promise<Page<AdminProductEntity>> {
    const { page, limit, ...filter } = input;
    const [items, total] = await Promise.all([
      this.catalogRepo.findProducts(filter, { skip: (page - 1) * limit, take: limit }),
      this.catalogRepo.countProducts(filter),
    ]);
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async getById(id: string): Promise<AdminProductEntity> {
    const product = await this.catalogRepo.findProductById(id);
    if (!product) throw new NotFoundError('Product not found');
    return product;
  }

  async create(input: CreateProductInput): Promise<AdminProductEntity> {
    this.assertOldPrice(input.price, input.oldPrice);
    const stock = input.sizes.length > 0 ? totalStock(input.sizes) : input.stock;
    if (stock === undefined) throw new BadRequestError('Enter the stock');
    const slug = await uniqueSlug(input.name, (s) => this.catalogRepo.productSlugExists(s));
    const sku = input.sku ?? `MC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    return this.catalogRepo
      .createProduct({
        ...input,
        video: input.video ?? null,
        supplierUrl: input.supplierUrl ?? null,
        costPrice: input.costPrice ?? null,
        stock,
        sku,
        slug,
      })
      .catch(rethrow);
  }

  /** The address (slug) stays as it was, so links to the product keep working. */
  async update(id: string, input: UpdateProductInput): Promise<AdminProductEntity> {
    const existing = await this.getById(id);
    const { expectedStock, expectedSizes, ...data } = input;
    if (data.price !== undefined || data.oldPrice !== undefined) {
      this.assertOldPrice(
        data.price ?? existing.price,
        data.oldPrice === undefined ? existing.oldPrice : data.oldPrice,
      );
    }
    if (data.sizes?.length) data.stock = totalStock(data.sizes);
    else if (!data.sizes && data.stock !== undefined && existing.sizes.length > 0) {
      throw new BadRequestError('Set the stock of each size instead');
    }

    const updated = await this.catalogRepo
      .updateProduct(id, data, {
        // Next to sizes, the total says nothing the sizes do not.
        ...(data.stock !== undefined && !data.sizes ? { stock: expectedStock } : {}),
        ...(data.sizes ? { sizes: expectedSizes } : {}),
      })
      .catch(rethrow);
    if (!updated) {
      const current = await this.getById(id);
      throw new ConflictError(
        `The stock changed to ${
          current.sizes.map((s) => `${s.name}: ${s.stock}`).join(', ') || current.stock
        } while you were editing. Check it and save again.`,
        { stock: current.stock, sizes: current.sizes },
      );
    }
    return updated;
  }

  /** Past orders keep their own copy of the name, picture and price. */
  async delete(id: string): Promise<void> {
    await this.getById(id);
    await this.catalogRepo.deleteProduct(id);
  }

  private assertOldPrice(price: number, oldPrice: number | null): void {
    if (oldPrice !== null && oldPrice <= price) {
      throw new BadRequestError('The price before the offer must be higher than the price');
    }
  }
}
