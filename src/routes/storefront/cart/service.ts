import type { ICartRepository } from '../../../domain/repositories/ICartRepository';
import type { ICouponRepository } from '../../../domain/repositories/ICouponRepository';
import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type {
  AddCartItemInput,
  ICartService,
} from '../../../domain/services/ICartService';
import type { CartEntity, CartIdentity } from '../../../domain/types/cart';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../../utils/errors';
import { INVALID_COUPON } from '../../../utils/coupon';
import { stockFor } from '../../../utils/stock';
import { runTransaction } from '../../../utils/transaction';
import { MAX_QTY } from './dto';

export class CartService implements ICartService {
  constructor(
    private readonly cartRepo: ICartRepository,
    private readonly productRepo: IProductRepository,
    private readonly couponRepo: ICouponRepository,
  ) {}

  async getCart(identity: CartIdentity): Promise<CartEntity> {
    return this.cartRepo.getHydratedCart(identity);
  }

  async addItem(identity: CartIdentity, input: AddCartItemInput): Promise<CartEntity> {
    if (!identity.userId && !identity.guestId) {
      throw new BadRequestError('A cart id (x-cart-id) or sign in is required');
    }

    const product = await this.productRepo.findById(input.productId);
    if (!product) throw new NotFoundError('This product is no longer available');

    const size = input.size || null;
    if (product.sizes.length > 0 && (!size || !product.sizes.some((s) => s.name === size))) {
      throw new BadRequestError('Please choose a size');
    }
    if (product.sizes.length === 0 && size) {
      throw new BadRequestError('This product does not come in sizes');
    }

    await runTransaction(async (tx) => {
      const cartId = await this.cartRepo.findOrCreateCartId(identity, tx);
      await this.cartRepo.lockCart(cartId, tx);
      const lines = await this.cartRepo.listItems(cartId, tx);
      const line = lines.find((l) => l.productId === product.id && l.size === size);
      const qty = (line?.qty ?? 0) + input.qty;
      this.assertAvailable(qty, stockFor(product, size), size);
      if (qty > MAX_QTY) {
        throw new ConflictError(`You can order up to ${MAX_QTY} of one item`);
      }
      await this.cartRepo.setItemQty(cartId, product.id, size, qty, tx);
    });
    return this.cartRepo.getHydratedCart(identity);
  }

  async updateItemQty(
    identity: CartIdentity,
    itemId: string,
    qty: number,
  ): Promise<CartEntity> {
    const cartId = await this.mustFindCart(identity);
    await runTransaction(async (tx) => {
      await this.cartRepo.lockCart(cartId, tx);
      const lines = await this.cartRepo.listItems(cartId, tx);
      const item = lines.find((line) => line.id === itemId);
      if (!item) throw new NotFoundError('Cart item not found');

      // Making the quantity smaller is always allowed.
      if (qty > item.qty) {
        const product = await this.productRepo.findById(item.productId, tx);
        if (!product) throw new ConflictError('This product is no longer available');
        this.assertAvailable(qty, stockFor(product, item.size), item.size);
      }
      await this.cartRepo.setItemQty(cartId, item.productId, item.size, qty, tx);
    });
    return this.cartRepo.getHydratedCart(identity);
  }

  async removeItem(identity: CartIdentity, itemId: string): Promise<CartEntity> {
    const cartId = await this.mustFindCart(identity);
    if (!(await this.cartRepo.deleteItem(cartId, itemId))) {
      throw new NotFoundError('Cart item not found');
    }
    return this.cartRepo.getHydratedCart(identity);
  }

  async applyCoupon(identity: CartIdentity, code: string): Promise<CartEntity> {
    const cartId = await this.cartRepo.findCartId(identity);
    if (!cartId) throw new BadRequestError('Your cart is empty');
    if (!(await this.couponRepo.findByCode(code))) throw new BadRequestError(INVALID_COUPON);

    return runTransaction(async (tx) => {
      await this.cartRepo.lockCart(cartId, tx);
      await this.cartRepo.setCoupon(cartId, code, tx);
      const cart = await this.cartRepo.getHydratedCart(identity, tx);
      if (cart.items.length === 0) throw new BadRequestError('Your cart is empty');
      // Undoes the change, so a coupon that was working stays.
      if (cart.coupon?.problem) throw new BadRequestError(cart.coupon.problem);
      return cart;
    });
  }

  async removeCoupon(identity: CartIdentity): Promise<CartEntity> {
    const cartId = await this.cartRepo.findCartId(identity);
    if (cartId) await this.cartRepo.setCoupon(cartId, null);
    return this.cartRepo.getHydratedCart(identity);
  }

  async clearCart(identity: CartIdentity): Promise<CartEntity> {
    const cartId = await this.cartRepo.findCartId(identity);
    if (cartId) await this.cartRepo.clearCart(cartId);
    return this.cartRepo.getHydratedCart(identity);
  }

  async mergeCart(userId: string, guestId: string | null): Promise<CartEntity> {
    const identity: CartIdentity = { userId, guestId: null };
    if (guestId) {
      await runTransaction(async (tx) => {
        const guestCartId = await this.cartRepo.findCartId({ userId: null, guestId }, tx);
        if (!guestCartId) return;
        // Locked and then read, so merging twice at once does not double the items.
        await this.cartRepo.lockCart(guestCartId, tx);
        const guestItems = await this.cartRepo.listItems(guestCartId, tx);

        const cartId = await this.cartRepo.findOrCreateCartId(identity, tx);
        await this.cartRepo.lockCart(cartId, tx);
        const own = await this.cartRepo.listItems(cartId, tx);
        for (const item of guestItems) {
          const existing = own.find(
            (o) => o.productId === item.productId && o.size === item.size,
          );
          await this.cartRepo.setItemQty(
            cartId,
            item.productId,
            item.size,
            Math.min((existing?.qty ?? 0) + item.qty, MAX_QTY),
            tx,
          );
        }
        await this.cartRepo.moveCoupon(guestCartId, cartId, tx);
        await this.cartRepo.deleteCart(guestCartId, tx);
      });
    }
    return this.cartRepo.getHydratedCart(identity);
  }

  private assertAvailable(wanted: number, stock: number, size: string | null): void {
    if (wanted <= stock) return;
    const what = size ? `Size ${size}` : 'This product';
    throw new ConflictError(
      stock > 0
        ? `Only ${stock} left in ${size ? `size ${size}` : 'stock'}`
        : `${what} is out of stock`,
      { availableStock: stock },
    );
  }

  private async mustFindCart(identity: CartIdentity): Promise<string> {
    const cartId = await this.cartRepo.findCartId(identity);
    if (!cartId) throw new NotFoundError('Cart item not found');
    return cartId;
  }
}
