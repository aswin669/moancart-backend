export interface CartIdentity {
  userId: string | null;
  guestId: string | null;
}

export interface CartItemEntity {
  id: string;
  productId: string;
  size: string | null;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  availableStock: number;
  /** False when the product was withdrawn or has fewer left than `qty`. */
  inStock: boolean;
  product: {
    name: string;
    slug: string;
    image: string;
    oldPrice: number | null;
  };
}

export interface CartCouponEntity {
  id: string;
  code: string;
  /** Why it takes nothing off at the moment, or null when it does. */
  problem: string | null;
}

export interface CartEntity {
  items: CartItemEntity[];
  itemCount: number;
  subtotal: number;
  coupon: CartCouponEntity | null;
  discount: number;
  shippingFee: number;
  total: number;
}
