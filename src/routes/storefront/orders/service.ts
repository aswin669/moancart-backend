import crypto from 'crypto';

import type { ICartRepository } from '../../../domain/repositories/ICartRepository';
import type { INotificationRepository } from '../../../domain/repositories/INotificationRepository';
import type { IOrderRepository } from '../../../domain/repositories/IOrderRepository';
import type { IProductRepository } from '../../../domain/repositories/IProductRepository';
import type { IReturnRepository } from '../../../domain/repositories/IReturnRepository';
import type { IStoreSettingsRepository } from '../../../domain/repositories/IStoreSettingsRepository';
import type { IUserRepository } from '../../../domain/repositories/IUserRepository';
import type { ICustomerMailer } from '../../../domain/services/ICustomerMailer';
import type {
  IOrderService,
  PlaceOrderInput,
  RequestReturnInput,
} from '../../../domain/services/IOrderService';
import type { CartIdentity } from '../../../domain/types/cart';
import type { OrderDetailEntity, OrderEntity } from '../../../domain/types/order';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  PriceChangedError,
} from '../../../utils/errors';
import { returnOrderStock } from '../../../utils/orderStatus';
import { returnDeadline } from '../../../utils/returnStatus';
import { runTransaction } from '../../../utils/transaction';

// No 0/O or 1/I: customers read these out over the phone.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function newOrderNumber(): string {
  const random = Array.from(crypto.randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]);
  return `MC-${random.join('')}`;
}

export class OrderService implements IOrderService {
  constructor(
    private readonly orderRepo: IOrderRepository,
    private readonly cartRepo: ICartRepository,
    private readonly productRepo: IProductRepository,
    private readonly notificationRepo: INotificationRepository,
    private readonly userRepo: IUserRepository,
    private readonly mailer: ICustomerMailer,
    private readonly returnRepo: IReturnRepository,
    private readonly settingsRepo: IStoreSettingsRepository,
  ) {}

  async place(userId: string, input: PlaceOrderInput): Promise<OrderEntity> {
    const identity: CartIdentity = { userId, guestId: null };
    const cartId = await this.cartRepo.findCartId(identity);
    if (!cartId) throw new BadRequestError('Your cart is empty');

    const placed = await runTransaction(async (tx) => {
      // A second tap on "Place order" waits here, then finds an empty cart.
      await this.cartRepo.lockCart(cartId, tx);
      await this.cartRepo.lockCoupon(cartId, tx);
      const cart = await this.cartRepo.getHydratedCart(identity, tx);
      if (cart.items.length === 0) throw new BadRequestError('Your cart is empty');
      if (cart.total !== input.expectedTotal) throw new PriceChangedError(cart.total);

      // Always in the same order, so two orders cannot wait on each other's products.
      const byProduct = [...cart.items].sort((a, b) => (a.productId < b.productId ? -1 : 1));
      for (const item of byProduct) {
        const taken =
          item.availableStock > 0 &&
          (await this.productRepo.takeStock(item.productId, item.size, item.qty, tx));
        if (!taken) {
          throw new ConflictError(
            `Not enough stock for ${item.product.name}${item.size ? `, size ${item.size}` : ''}. Please update your cart.`,
            { productId: item.productId },
          );
        }
      }

      const coupon = cart.coupon && !cart.coupon.problem ? cart.coupon : null;
      const order = await this.orderRepo.create(
        {
          orderNumber: newOrderNumber(),
          userId,
          subtotal: cart.subtotal,
          discount: cart.discount,
          couponId: coupon?.id ?? null,
          couponCode: coupon?.code ?? null,
          shippingFee: cart.shippingFee,
          total: cart.total,
          address: input.address,
          items: cart.items.map((item) => ({
            productId: item.productId,
            name: item.product.name,
            slug: item.product.slug,
            image: item.product.image,
            size: item.size,
            unitPrice: item.unitPrice,
            qty: item.qty,
          })),
        },
        tx,
      );
      await this.cartRepo.clearCart(cartId, tx);
      await this.notificationRepo.create(
        {
          userId,
          title: 'Order placed',
          body: `We have received your order ${order.orderNumber}.`,
          link: `/orders/${order.orderNumber}`,
        },
        tx,
      );
      return order;
    });
    // Only now: an order that was rolled back must not be announced.
    await this.emailCustomer(userId, placed);
    return placed;
  }

  async list(userId: string): Promise<OrderEntity[]> {
    return this.orderRepo.findByUser(userId);
  }

  async getByNumber(userId: string, orderNumber: string): Promise<OrderDetailEntity> {
    const [order, settings] = await Promise.all([
      this.orderRepo.findByNumber(userId, orderNumber),
      this.settingsRepo.find(),
    ]);
    if (!order) throw new NotFoundError('Order not found');
    // Without the store's details there are no return terms to go by.
    const returnUntil =
      settings && order.status === 'DELIVERED' && order.deliveredAt
        ? returnDeadline(order.deliveredAt, settings.returnDays)
        : null;
    return { ...order, returnUntil, canReturn: returnUntil !== null && returnUntil > new Date() };
  }

  async cancel(userId: string, orderNumber: string): Promise<OrderDetailEntity> {
    const order = await this.getByNumber(userId, orderNumber);
    await runTransaction(async (tx) => {
      const changed = await this.orderRepo.changeStatus(
        order.id,
        ['PENDING', 'CONFIRMED'],
        'CANCELLED',
        tx,
      );
      if (!changed) throw new ConflictError('This order can no longer be cancelled');

      await returnOrderStock(this.productRepo, order, tx);
      await this.notificationRepo.create(
        {
          userId,
          title: 'Order cancelled',
          body: `Your order ${order.orderNumber} has been cancelled.`,
          link: `/orders/${order.orderNumber}`,
        },
        tx,
      );
    });
    const cancelled = await this.getByNumber(userId, orderNumber);
    await this.emailCustomer(userId, cancelled);
    return cancelled;
  }

async requestReturn(
    userId: string,
    orderNumber: string,
    { itemId, ...input }: RequestReturnInput,
  ): Promise<OrderDetailEntity> {
    const order = await this.getByNumber(userId, orderNumber);
    const item = order.items.find((i) => i.id === itemId);
    if (!item) throw new NotFoundError('This item is not part of the order');
    if (item.return) throw new ConflictError('A return was already asked for this item');
    if (!order.canReturn) throw new ConflictError('This order can no longer be returned');
    if (input.qty > item.qty) {
      throw new BadRequestError(`You ordered ${item.qty} of this item`);
    }
    if (!(await this.returnRepo.create({ orderItemId: itemId, ...input }))) {
      throw new ConflictError('A return was already asked for this item');
    }
    return this.getByNumber(userId, orderNumber);
  }

  private async emailCustomer(userId: string, order: OrderEntity): Promise<void> {
    // The order is saved: failing here must not make it look otherwise.
    const user = await this.userRepo.findById(userId).catch(() => null);
    if (user) this.mailer.orderUpdate(user, order);
  }
}
