import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, sentMail, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import {
  ADDRESS,
  createCategory,
  createCoupon,
  createProduct,
  registerCustomer,
  signInAdmin,
} from './helpers/fixtures';

type Headers = Record<string, string>;

const STORE = {
  businessName: 'Test Traders',
  address: '1 Market Road, Kochi',
  phone: '9876543210',
  email: 'Help@Example.com',
  supportHours: '',
  grievanceOfficer: null,
  deliveryTime: '5 to 8 days',
  returnDays: 7,
  refundDays: 5,
};
const DAY = 24 * 60 * 60 * 1000;

describe('Store details, tracking, returns and profit', () => {
  let app: TestApp;
  let categoryId: string;
  let admin: Headers;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
    categoryId = (await createCategory()).id;
    admin = bearer((await signInAdmin(app)).accessToken);
  });
  afterAll(() => app.close());

  const bearer = (token: string): Headers => ({ Authorization: `Bearer ${token}` });
  const get = (url: string, auth: Headers = admin) => request(app.server).get(`/api${url}`).set(auth);
  const patch = (url: string, body: object) =>
    request(app.server).patch(`/api/admin${url}`).set(admin).send(body);
  const stockOf = async (id: string) =>
    (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;
  const move = (number: string, status: string) =>
    patch(`/orders/${number}/status`, { status }).expect(200);

  async function placeOrder(lines: Array<{ productId: string; qty: number; size?: string }>, code?: string) {
    const auth = bearer((await registerCustomer(app)).accessToken);
    for (const line of lines) {
      await request(app.server).post('/api/cart/items').set(auth).send(line).expect(200);
    }
    if (code) await request(app.server).post('/api/cart/coupon').set(auth).send({ code }).expect(200);
    const { total } = (await get('/cart', auth).expect(200)).body.data;
    const placed = await request(app.server)
      .post('/api/orders')
      .set(auth)
      .send({ address: ADDRESS, expectedTotal: total })
      .expect(201);
    return { auth, order: placed.body.data, number: placed.body.data.orderNumber as string };
  }
  async function deliver(number: string) {
    for (const status of ['CONFIRMED', 'SHIPPED', 'DELIVERED']) await move(number, status);
  }
  const ask = (auth: Headers, number: string, body: object) =>
    request(app.server)
      .post(`/api/orders/${number}/returns`)
      .set(auth)
      .send({ qty: 1, reason: 'SIZE', details: null, refundTo: null, ...body });
  const orderOf = async (auth: Headers, number: string) =>
    (await get(`/orders/${number}`, auth).expect(200)).body.data;
  const returnOf = async (number: string) =>
    (await get(`/admin/returns?search=${number}`).expect(200)).body.data[0];
  const complete = (id: string, body: object = {}) =>
    patch(`/returns/${id}`, {
      status: 'COMPLETED',
      reply: null,
      refundAmount: 0,
      costRecovered: 0,
      restock: false,
      ...body,
    });

  it('store: nothing is promised until it is filled in', async () => {
    const product = await createProduct(categoryId, { price: 100 });
    const { auth, order, number } = await placeOrder([{ productId: product.id, qty: 1 }]);
    await deliver(number);
    expect((await get('/store', {}).expect(200)).body.data).toBeNull();
    expect((await get('/admin/store').expect(200)).body.data).toBeNull();
    expect(await orderOf(auth, number)).toMatchObject({ canReturn: false, returnUntil: null });
    await ask(auth, number, { itemId: order.items[0].id }).expect(409);

    for (const wrong of [{ returnDays: 0 }, { email: 'x' }, { businessName: ' ' }, { phone: '12' }]) {
      await patch('/store', { ...STORE, ...wrong }).expect(400);
    }
    await patch('/store', STORE).expect(200);
    await patch('/store', { ...STORE, refundDays: 6 }).expect(200);
    expect((await get('/store', {}).expect(200)).body.data).toMatchObject({
      businessName: 'Test Traders',
      email: 'help@example.com',
      supportHours: null,
      refundDays: 6,
      shippingFee: expect.any(Number),
      freeShippingMin: expect.any(Number),
    });
    const log = (await get('/admin/activity?area=store').expect(200)).body.data;
    expect(log[0].changes).toEqual([{ field: 'refundDays', from: '5', to: '6' }]);
    expect(await orderOf(auth, number)).toMatchObject({ canReturn: true });
  });

  it('tracking: shown to the customer, who hears about a new number once', async () => {
    const product = await createProduct(categoryId, { price: 100 });
    const { auth, number } = await placeOrder([{ productId: product.id, qty: 1 }]);
    const url = `/orders/${number}/tracking`;
    const tracking = { courier: 'Fast Post', trackingNumber: 'FP-1', trackingUrl: 'https://track.example.com/FP-1' };
    await patch(url, { ...tracking, trackingUrl: 'javascript:alert(1)' }).expect(400);
    await patch('/orders/NONE/tracking', tracking).expect(404);
    await patch(url, tracking).expect(200);
    await move(number, 'CONFIRMED');
    await move(number, 'SHIPPED');
    expect(sentMail.at(-1)?.text).toContain('Tracking number: Fast Post FP-1');
    const count = sentMail.length;
    await patch(url, { ...tracking, courier: 'Faster Post' }).expect(200);
    expect(sentMail).toHaveLength(count);
    await patch(url, { ...tracking, trackingNumber: 'FP-2' }).expect(200);
    expect(sentMail).toHaveLength(count + 1);
    expect(await orderOf(auth, number)).toMatchObject({ trackingNumber: 'FP-2', courier: 'Fast Post' });
    const notes = (await get('/notifications', auth).expect(200)).body.data;
    expect(notes.filter((n: { title: string }) => n.title === 'Follow your parcel')).toHaveLength(1);
  });

  it('returns: only delivered items of one’s own order, in time, once', async () => {
    const product = await createProduct(categoryId, { price: 100 });
    const { auth, order, number } = await placeOrder([{ productId: product.id, qty: 2 }]);
    const itemId = order.items[0].id;
    await ask(auth, number, { itemId }).expect(409);
    await deliver(number);

    const stranger = bearer((await registerCustomer(app)).accessToken);
    await ask({}, number, { itemId }).expect(401);
    await ask(stranger, number, { itemId }).expect(404);
    await ask(auth, number, { itemId, qty: 3 }).expect(400);
    await ask(auth, number, { itemId, reason: 'BORED' }).expect(400);
    await ask(auth, number, { itemId: categoryId }).expect(404);

    const late = new Date(Date.now() - 8 * DAY);
    await prisma.order.update({ where: { id: order.id }, data: { deliveredAt: late } });
    expect(await orderOf(auth, number)).toMatchObject({ canReturn: false });
    await ask(auth, number, { itemId }).expect(409);
    await prisma.order.update({ where: { id: order.id }, data: { deliveredAt: new Date(Date.now() - 6 * DAY) } });

    const both = await Promise.all([ask(auth, number, { itemId }), ask(auth, number, { itemId })]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await orderOf(auth, number)).items[0].return).toMatchObject({ status: 'REQUESTED', qty: 1 });
    expect((await get('/admin/dashboard').expect(200)).body.data.openReturns).toBe(1);
  });

  it('returns: accept, complete once, refund and restock; cost stays with staff', async () => {
    const shirt = await createProduct(categoryId, { price: 100, costPrice: 60, sizes: { S: 5 } });
    const lamp = await createProduct(categoryId, { price: 200, costPrice: 120 });
    const coupon = await createCoupon({ type: 'FIXED', value: 40 });
    const { auth, order, number } = await placeOrder(
      [
        { productId: shirt.id, qty: 2, size: 'S' },
        { productId: lamp.id, qty: 1 },
      ],
      coupon.code,
    );
    await deliver(number);
    const itemId = order.items.find((i: { size: string | null }) => i.size === 'S').id;
    await ask(auth, number, { itemId, qty: 1, details: 'Too small', refundTo: 'name@upi' }).expect(201);

    const found = await returnOf(number);
    expect(found).toMatchObject({ paid: 90, cost: 60, refundTo: 'name@upi', nextStatuses: ['APPROVED', 'REJECTED'] });
    await complete(found.id).expect(409);
    await patch(`/returns/${found.id}`, { status: 'APPROVED', reply: 'We collect it on Monday.' }).expect(200);
    expect(sentMail.at(-1)?.text).toContain('We collect it on Monday.');
    await complete(found.id, { refundAmount: order.total + 1 }).expect(400);
    const done = { refundAmount: 90, costRecovered: 60, restock: true };
    const results = await Promise.all([complete(found.id, done), complete(found.id, done)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stockOf(shirt.id)).toBe(4);
    expect(await stockOf(lamp.id)).toBe(9);

    const seen = await orderOf(auth, number);
    expect(seen.items.find((i: { id: string }) => i.id === itemId).return).toMatchObject({ status: 'COMPLETED', refundAmount: 90 });
    expect(JSON.stringify(seen)).not.toMatch(/cost|supplier|name@upi/i);
    const log = (await get('/admin/activity?area=returns').expect(200)).body.data;
    expect(log).toHaveLength(2);
    await patch(`/returns/${categoryId}`, { status: 'APPROVED', reply: null }).expect(404);
  });

  it('refunds of one order never add up to more than it cost', async () => {
    const [a, b] = await Promise.all([createProduct(categoryId, { price: 100 }), createProduct(categoryId, { price: 100 })]);
    const { auth, order, number } = await placeOrder([
      { productId: a.id, qty: 1 },
      { productId: b.id, qty: 1 },
    ]);
    await deliver(number);
    for (const item of order.items) await ask(auth, number, { itemId: item.id }).expect(201);
    const { body } = await get(`/admin/returns?search=${number}&status=REQUESTED`).expect(200);
    for (const { id } of body.data) await patch(`/returns/${id}`, { status: 'APPROVED', reply: null }).expect(200);
    const results = await Promise.all(
      body.data.map((r: { id: string }) => complete(r.id, { refundAmount: order.total - 50 })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it('profit: per month, without cancelled orders, less refunds and with the cost got back', async () => {
    await prisma.order.deleteMany();
    const known = await createProduct(categoryId, { price: 100, costPrice: 60 });
    const unknown = await createProduct(categoryId, { price: 50 });
    const first = await placeOrder([{ productId: known.id, qty: 2 }]);
    await deliver(first.number);
    await ask(first.auth, first.number, { itemId: first.order.items[0].id }).expect(201);
    const { id } = await returnOf(first.number);
    await patch(`/returns/${id}`, { status: 'APPROVED', reply: null }).expect(200);
    await complete(id, { refundAmount: 100, costRecovered: 60 }).expect(200);

    const second = await placeOrder([{ productId: known.id, qty: 1 }, { productId: unknown.id, qty: 3 }]);
    const cancelled = await placeOrder([{ productId: known.id, qty: 1 }]);
    await move(cancelled.number, 'CANCELLED');
    // 00:30 on 1 March in India is still February in UTC.
    const old = await placeOrder([{ productId: known.id, qty: 1 }]);
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1) - 5 * 60 * 60 * 1000);
    await prisma.order.update({ where: { id: old.order.id }, data: { createdAt: start } });

    const { data } = (await get('/admin/reports/profit?months=6').expect(200)).body;
    expect(data).toHaveLength(6);
    const sales = first.order.total + second.order.total;
    expect(data[0]).toEqual({
      month: expect.stringMatching(/^\d{4}-\d\d$/),
      orders: 2,
      sales,
      undelivered: second.order.total,
      refunds: 100,
      cost: 120 + 60 - 60,
      itemsWithoutCost: 1,
      profit: sales - 100 - 120,
    });
    expect(data[1]).toMatchObject({ orders: 0, sales: 0, profit: 0 });
    expect(data[2]).toMatchObject({ orders: 1, cost: 60 });
    await get('/admin/reports/profit?months=0').expect(400);
  });
});
