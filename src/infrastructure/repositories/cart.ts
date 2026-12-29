import { CategoryStatus, Prisma, ProductStatus } from '@prisma/client';

import type {
  ICartRepository,
  StoredCartItem,
} from '../../domain/repositories/ICartRepository';
import type {
  CartEntity,
  CartIdentity,
  CartItemEntity,
} from '../../domain/types/cart';
import { roundMoney, shippingFeeFor } from '../../utils/pricing';
import type { PrismaTransactionClient } from '../../utils/transaction';
import { prisma } from '../prisma';

const WITH_PRODUCT = {
  product: { include: { category: { select: { status: true } } } },
} satisfies Prisma.CartItemInclude;

type CartItemRow = Prisma.CartItemGetPayload<{ include: typeof WITH_PRODUCT }>;

function mapItem(row: CartItemRow): CartItemEntity {
  const { product } = row;
  const onShelf =
    product.status === ProductStatus.Active &&
    product.category.status === CategoryStatus.Active;
  const availableStock = onShelf ? product.stock : 0;
  const unitPrice = product.price.toNumber();
  return {
    id: row.id,
    productId: row.productId,
    size: row.size || null,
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
    const cart = where
      ? await (tx ?? prisma).cart.findUnique({
          where,
          include: {
            items: { include: WITH_PRODUCT, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
          },
        })
      : null;

    const items = (cart?.items ?? []).map(mapItem);
    const subtotal = roundMoney(items.reduce((sum, i) => sum + i.lineTotal, 0));
    const shippingFee = shippingFeeFor(subtotal);
    return {
      items,
      itemCount: items.reduce((sum, i) => sum + i.qty, 0),
      subtotal,
      shippingFee,
      total: roundMoney(subtotal + shippingFee),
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
  }

  async deleteCart(cartId: string, tx?: PrismaTransactionClient): Promise<void> {
    await (tx ?? prisma).cart.deleteMany({ where: { id: cartId } });
  }
}
