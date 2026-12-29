import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import {
  ADDRESS,
  createCategory,
  createProduct,
  guestId,
  registerCustomer,
} from './helpers/fixtures';

describe('Cart, wishlist and orders', () => {
  let app: TestApp;
  let categoryId: string;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
    categoryId = (await createCategory()).id;
  });
  afterAll(() => app.close());

  const add = (headers: Record<string, string>, body: object) =>
    request(app.server).post('/api/cart/items').set(headers).send(body);
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const stockOf = async (id: string) =>
    (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

  it('guest cart: adds up, respects stock, and is private to its id', async () => {
    const product = await createProduct(categoryId, { price: 19.99, stock: 3 });
    const guest = { 'x-cart-id': guestId() };
    await add(guest, { productId: product.id, qty: 1 }).expect(200);
    const res = await add(guest, { productId: product.id, qty: 2 }).expect(200);
    expect(res.body.data).toMatchObject({ itemCount: 3, subtotal: 59.97, shippingFee: 5, total: 64.97 });

    const tooMany = await add(guest, { productId: product.id, qty: 1 }).expect(409);
    expect(tooMany.body.message).toBe('Only 3 left in stock');

    const itemId = res.body.data.items[0].id;
    await request(app.server)
      .patch(`/api/cart/items/${itemId}`)
      .set({ 'x-cart-id': guestId() })
      .send({ qty: 1 })
      .expect(404);
    const smaller = await request(app.server).patch(`/api/cart/items/${itemId}`).set(guest).send({ qty: 1 }).expect(200);
    expect(smaller.body.data.itemCount).toBe(1);
    const empty = await request(app.server).delete(`/api/cart/items/${itemId}`).set(guest).expect(200);
    expect(empty.body.data).toMatchObject({ items: [], total: 0 });
    await add({ 'x-cart-id': 'guest-1' }, { productId: product.id }).expect(400);
  });

  it('sizes: required, checked, and each with its own stock', async () => {
    const shoe = await createProduct(categoryId, { price: 100, sizes: { '8': 1, '9': 2, '10': 0 } });
    const guest = { 'x-cart-id': guestId() };
    await add(guest, { productId: shoe.id }).expect(400);
    await add(guest, { productId: shoe.id, size: '99' }).expect(400);
    await add(guest, { productId: shoe.id, size: '8' }).expect(200);
    const res = await add(guest, { productId: shoe.id, size: '9' }).expect(200);
    expect(res.body.data.items).toHaveLength(2);
    const none = await add(guest, { productId: shoe.id, size: '8' }).expect(409);
    expect(none.body.message).toBe('Only 1 left in size 8');
    expect((await add(guest, { productId: shoe.id, size: '10' })).body.message).toBe('Size 10 is out of stock');
    await add(guest, { productId: shoe.id, size: '9' }).expect(200);
    await add(guest, { productId: shoe.id, size: '9' }).expect(409);
  });

  it('sizes: orders take and return the stock of the size', async () => {
    const shoe = await createProduct(categoryId, { price: 100, sizes: { '8': 1, '9': 2 } });
    const stock = async () => {
      const { sizes } = await prisma.product.findUniqueOrThrow({
        where: { id: shoe.id },
        include: { sizes: { orderBy: { position: 'asc' } } },
      });
      return [await stockOf(shoe.id), ...sizes.map((s) => s.stock)];
    };
    const buyers = await Promise.all([registerCustomer(app), registerCustomer(app)]);
    for (const b of buyers) await add(bearer(b.accessToken), { productId: shoe.id, size: '8' }).expect(200);
    const results = await Promise.all(
      buyers.map((b) =>
        request(app.server)
          .post('/api/orders')
          .set(bearer(b.accessToken))
          .send({ address: ADDRESS, expectedTotal: 100 }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await stock()).toEqual([2, 0, 2]);

    const winner = results.findIndex((r) => r.status === 201);
    const cancel = async (index: number) =>
      request(app.server)
        .post(`/api/orders/${results[index].body.data.orderNumber}/cancel`)
        .set(bearer(buyers[index].accessToken))
        .expect(200);
    await cancel(winner);
    expect(await stock()).toEqual([3, 1, 2]);
  });

  it('sizes: a returned size that is no longer sold leaves the stock alone', async () => {
    const shoe = await createProduct(categoryId, { price: 100, sizes: { '8': 1, '9': 2 } });
    const { accessToken } = await registerCustomer(app);
    const auth = bearer(accessToken);
    await add(auth, { productId: shoe.id, size: '8' }).expect(200);
    const order = await request(app.server)
      .post('/api/orders')
      .set(auth)
      .send({ address: ADDRESS, expectedTotal: 100 })
      .expect(201);
    await prisma.productSize.deleteMany({ where: { productId: shoe.id, size: '8' } });
    await request(app.server).post(`/api/orders/${order.body.data.orderNumber}/cancel`).set(auth).expect(200);
    expect(await stockOf(shoe.id)).toBe(2);
  });

  it('moves the guest cart to the customer once', async () => {
    const product = await createProduct(categoryId);
    const { accessToken } = await registerCustomer(app);
    const id = guestId();
    await add({ 'x-cart-id': id }, { productId: product.id, qty: 2 }).expect(200);
    const merge = () =>
      request(app.server).post('/api/cart/merge').set({ ...bearer(accessToken), 'x-cart-id': id });
    await Promise.all([merge().expect(200), merge().expect(200)]);
    const cart = await request(app.server).get('/api/cart').set(bearer(accessToken)).expect(200);
    expect(cart.body.data.itemCount).toBe(2);
  });

  it('wishlist needs sign-in and toggles', async () => {
    const product = await createProduct(categoryId);
    await request(app.server).get('/api/wishlist').expect(401);
    const { accessToken } = await registerCustomer(app);
    const toggle = () =>
      request(app.server).post('/api/wishlist/toggle').set(bearer(accessToken)).send({ productId: product.id });
    expect((await toggle()).body.data.wishlisted).toBe(true);
    const list = await request(app.server).get('/api/wishlist').set(bearer(accessToken)).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect((await toggle()).body.data.wishlisted).toBe(false);
  });

  it('orders: takes stock, empties the cart, cancels and restocks once', async () => {
    const product = await createProduct(categoryId, { price: 60, stock: 5 });
    const { accessToken } = await registerCustomer(app);
    const auth = bearer(accessToken);
    const place = (expectedTotal: number) =>
      request(app.server).post('/api/orders').set(auth).send({ address: ADDRESS, expectedTotal });

    expect((await place(0).expect(400)).body.message).toBe('Your cart is empty');
    await add(auth, { productId: product.id, qty: 2 }).expect(200);
    expect((await place(1).expect(409)).body.code).toBe('PRICE_CHANGED');

    // A double tap makes one order.
    const taps = await Promise.all([place(120), place(120)]);
    expect(taps.map((r) => r.status).sort()).toEqual([201, 400]);
    const order = taps.find((r) => r.status === 201)!.body.data;
    expect(order).toMatchObject({ status: 'PENDING', subtotal: 120, shippingFee: 0, total: 120 });
    expect(await stockOf(product.id)).toBe(3);

    const other = await registerCustomer(app);
    await request(app.server).get(`/api/orders/${order.orderNumber}`).set(bearer(other.accessToken)).expect(404);

    const cancel = () => request(app.server).post(`/api/orders/${order.orderNumber}/cancel`).set(auth);
    const cancels = await Promise.all([cancel(), cancel()]);
    expect(cancels.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stockOf(product.id)).toBe(5);

    const notes = await request(app.server).get('/api/notifications').set(auth).expect(200);
    expect(notes.body.data.map((n: { title: string }) => n.title)).toEqual(['Order cancelled', 'Order placed']);
    expect((await request(app.server).get('/api/notifications')).body.data).toEqual([]);
  });

  it('two customers cannot both buy the last one', async () => {
    const product = await createProduct(categoryId, { price: 100, stock: 1 });
    const buyers = await Promise.all([registerCustomer(app), registerCustomer(app)]);
    for (const b of buyers) await add(bearer(b.accessToken), { productId: product.id }).expect(200);
    const results = await Promise.all(
      buyers.map((b) =>
        request(app.server)
          .post('/api/orders')
          .set(bearer(b.accessToken))
          .send({ address: ADDRESS, expectedTotal: 100 }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await stockOf(product.id)).toBe(0);
  });

  it('needs a complete address', async () => {
    const { accessToken } = await registerCustomer(app);
    const res = await request(app.server)
      .post('/api/orders')
      .set(bearer(accessToken))
      .send({ address: { ...ADDRESS, city: '' }, expectedTotal: 1 })
      .expect(400);
    expect(res.body.message).toBe('Enter your city');
  });
});
