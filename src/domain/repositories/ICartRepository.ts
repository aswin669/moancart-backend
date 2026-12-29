import type { PrismaTransactionClient } from '../../utils/transaction';
import type { CartEntity, CartIdentity } from '../types/cart';

export interface StoredCartItem {
  id: string;
  productId: string;
  size: string | null;
  qty: number;
}

export interface ICartRepository {
  getHydratedCart(
    identity: CartIdentity,
    tx?: PrismaTransactionClient,
  ): Promise<CartEntity>;
  findCartId(
    identity: CartIdentity,
    tx?: PrismaTransactionClient,
  ): Promise<string | null>;
  findOrCreateCartId(
    identity: CartIdentity,
    tx?: PrismaTransactionClient,
  ): Promise<string>;
  /** Holds the cart until the transaction ends, so two changes cannot overlap. */
  lockCart(cartId: string, tx: PrismaTransactionClient): Promise<void>;
  /** Holds the cart's coupon too, so its last use cannot go to two orders. */
  lockCoupon(cartId: string, tx: PrismaTransactionClient): Promise<void>;
  setCoupon(cartId: string, code: string | null, tx?: PrismaTransactionClient): Promise<void>;
  /** The visitor's coupon, if any, replaces the customer's. */
  moveCoupon(fromCartId: string, toCartId: string, tx: PrismaTransactionClient): Promise<void>;
  listItems(cartId: string, tx?: PrismaTransactionClient): Promise<StoredCartItem[]>;
  setItemQty(
    cartId: string,
    productId: string,
    size: string | null,
    qty: number,
    tx?: PrismaTransactionClient,
  ): Promise<void>;
  /** False when the cart has no such line. */
  deleteItem(cartId: string, itemId: string): Promise<boolean>;
  /** Takes the coupon off as well. */
  clearCart(cartId: string, tx?: PrismaTransactionClient): Promise<void>;
  deleteCart(cartId: string, tx?: PrismaTransactionClient): Promise<void>;
}
