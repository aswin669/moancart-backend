import { CategoryStatus, OrderStatus, Prisma, ProductStatus } from '@prisma/client';

import type {
  ICartRepository,
  StoredCartItem,
} from '../../domain/repositories/ICartRepository';
import type {
  CartEntity,
  CartIdentity,
  CartItemEntity,
} from '../../domain/types/cart';
import { couponDiscount, couponProblem } from '../../utils/coupon';
import { roundMoney, shippingFeeFor } from '../../utils/pricing';
import { stockFor } from '../../utils/stock';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';
import { mapCoupon } from './coupon';

const WITH_PRODUCT = {
  product: {
    include: { category: { select: { status: true } }, sizes: true },
  },
} satisfies Prisma.CartItemInclude;

type CartItemRow = Prisma.CartItemGetPayload<{ include: typeof WITH_PRODUCT }>;

function mapItem(row: CartItemRow): CartItemEntity {
  const { product } = row;
  const onShelf =
    product.status === ProductStatus.Active &&
    product.category.status === CategoryStatus.Active;
  const size = row.size || null;
  const sizes = product.sizes.map((s) => ({ name: s.size, stock: s.stock }));
  const availableStock = onShelf ? stockFor({ stock: product.stock, sizes }, size) : 0;
  const unitPrice = product.price.toNumber();
  return {
    id: row.id,
    productId: row.productId,
    size,
    qty: row.qty,
    unitPrice,
    lineTotal: roundMoney(unitPrice * row.qty),
    availableStock,
    inStock: availableStock >= row.qty,
    product: {
      name: product.name,
      slug: product.slug,
      image: product.image,
      oldPrice: product.oldPrice?.toNumber() ?? null,
    },
  };
}

/** A signed-in customer always uses their own cart, whatever guest id is sent. */
function whereCart(identity: CartIdentity): Prisma.CartWhereUniqueInput | null {
  if (identity.userId) return { userId: identity.userId };
  if (identity.guestId) return { guestId: identity.guestId };
  return null;
}

export class CartRepository implements ICartRepository {
  async getHydratedCart(
    identity: CartIdentity,
    tx?: PrismaTransactionClient,
  ): Promise<CartEntity> {
    const where = whereCart(identity);
    const db = tx ?? prisma;
    const cart = where
      ? await db.cart.findUnique({
          where,
          include: {
            coupon: true,
            items: { include: WITH_PRODUCT, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
          },
        })
      : null;

    const items = (cart?.items ?? []).map(mapItem);
    const subtotal = roundMoney(items.reduce((sum, i) => sum + i.lineTotal, 0));
    const shippingFee = shippingFeeFor(subtotal);

    let coupon: CartEntity['coupon'] = null;
    let discount = 0;
    if (cart?.coupon) {
      const entity = mapCoupon(cart.coupon);
      const uses = { couponId: entity.id, status: { not: OrderStatus.CANCELLED } };
      const used = await db.order.count({ where: uses });
      const usedByCustomer = cart.userId
        ? await db.order.count({ where: { ...uses, userId: cart.userId } })
        : 0;
      const problem = couponProblem(entity, { subtotal, used, usedByCustomer });
      coupon = { id: entity.id, code: entity.code, problem };
      if (!problem) discount = couponDiscount(entity, subtotal);
    }
    return {
      items,
      itemCount: items.reduce((sum, i) => sum + i.qty, 0),
      subtotal,
      coupon,
      discount,
      shippingFee,
      total: roundMoney(subtotal - discount + shippingFee),
    };
  }

  async findCartId(
    identity: CartIdentity,
    tx?: PrismaTransactionClient,
  ): Promise<string | null> {
    const where = whereCart(identity);
    if (!where) return null;
    const cart = await (tx ?? prisma).cart.findUnique({ where, select: { id: true } });
    return cart?.id ?? null;
  }

  async findOrCreateCartId(
    identity: CartIdentity,
    tx?: PrismaTransactionClient,
  ): Promise<string> {
    const key = identity.userId
      ? { userId: identity.userId }
      : { guestId: identity.guestId as string };
    const cart = await (tx ?? prisma).cart.upsert({
      where: key,
      create: key,
      update: {},
      select: { id: true },
    });
    return cart.id;
  }

  async lockCart(cartId: string, tx: PrismaTransactionClient): Promise<void> {
    await tx.$queryRaw`SELECT id FROM carts WHERE id = ${cartId} FOR UPDATE`;
  }

  async lockCoupon(cartId: string, tx: PrismaTransactionClient): Promise<void> {
    await tx.$queryRaw`
      SELECT coupons.id FROM coupons JOIN carts ON carts."couponId" = coupons.id
      WHERE carts.id = ${cartId} FOR UPDATE OF coupons`;
  }

  async setCoupon(
    cartId: string,
    code: string | null,
    tx?: PrismaTransactionClient,
  ): Promise<void> {
    await (tx ?? prisma).cart.update({
      where: { id: cartId },
      data: { coupon: code ? { connect: { code } } : { disconnect: true } },
    });
  }

  async moveCoupon(
    fromCartId: string,
    toCartId: string,
    tx: PrismaTransactionClient,
  ): Promise<void> {
    const from = await tx.cart.findUnique({
      where: { id: fromCartId },
      select: { couponId: true },
    });
    if (!from?.couponId) return;
    await tx.cart.update({ where: { id: toCartId }, data: { couponId: from.couponId } });
  }

  async listItems(
    cartId: string,
    tx?: PrismaTransactionClient,
  ): Promise<StoredCartItem[]> {
    const rows = await (tx ?? prisma).cartItem.findMany({
      where: { cartId },
      select: { id: true, productId: true, size: true, qty: true },
    });
    return rows.map((row) => ({ ...row, size: row.size || null }));
  }

  async setItemQty(
    cartId: string,
    productId: string,
    size: string | null,
    qty: number,
    tx?: PrismaTransactionClient,
  ): Promise<void> {
    const key = { cartId, productId, size: size ?? '' };
    await (tx ?? prisma).cartItem.upsert({
      where: { cartId_productId_size: key },
      create: { ...key, qty },
      update: { qty },
    });
  }

  async deleteItem(cartId: string, itemId: string): Promise<boolean> {
    const { count } = await prisma.cartItem.deleteMany({
      where: { id: itemId, cartId },
    });
    return count === 1;
  }

  async clearCart(cartId: string, tx?: PrismaTransactionClient): Promise<void> {
    await (tx ?? prisma).cartItem.deleteMany({ where: { cartId } });
    await (tx ?? prisma).cart.updateMany({ where: { id: cartId }, data: { couponId: null } });
  }

  async deleteCart(cartId: string, tx?: PrismaTransactionClient): Promise<void> {
    await (tx ?? prisma).cart.deleteMany({ where: { id: cartId } });
  }
}
