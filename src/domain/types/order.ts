export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface ShippingAddress {
  name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderItemEntity {
  id: string;
  productId: string | null;
  name: string;
  slug: string;
  image: string;
  size: string | null;
  unitPrice: number;
  qty: number;
}

export interface OrderEntity {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: 'COD';
  subtotal: number;
  discount: number;
  couponCode: string | null;
  shippingFee: number;
  total: number;
  address: ShippingAddress;
  items: OrderItemEntity[];
  createdAt: Date;
}
