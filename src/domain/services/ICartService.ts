import type { CartEntity, CartIdentity } from '../types/cart';

export interface AddCartItemInput {
  productId: string;
  size?: string | null;
  qty: number;
}

export interface ICartService {
  getCart(identity: CartIdentity): Promise<CartEntity>;
  addItem(identity: CartIdentity, input: AddCartItemInput): Promise<CartEntity>;
  updateItemQty(
    identity: CartIdentity,
    itemId: string,
    qty: number,
  ): Promise<CartEntity>;
  removeItem(identity: CartIdentity, itemId: string): Promise<CartEntity>;
  applyCoupon(identity: CartIdentity, code: string): Promise<CartEntity>;
  removeCoupon(identity: CartIdentity): Promise<CartEntity>;
  clearCart(identity: CartIdentity): Promise<CartEntity>;
  /** Moves the visitor's cart into the customer's after signing in. */
  mergeCart(userId: string, guestId: string | null): Promise<CartEntity>;
}
