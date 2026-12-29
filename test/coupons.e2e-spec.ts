import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, sentMail, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import {
  ADDRESS,
  createCategory,
  createCoupon,
  createProduct,
  guestId,
  registerCustomer,
  signInAdmin,
} from './helpers/fixtures';

type Headers = Record<string, string>;

describe('Coupons', () => {
  let app: TestApp;
  let productId: string;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
    productId = (await createProduct((await createCategory()).id, { price: 50, stock: 1000 })).id;
  });
  afterAll(() => app.close());

  const bearer = (token: string): Headers => ({ Authorization: `Bearer ${token}` });
  const customer = async () => bearer((await registerCustomer(app)).accessToken);
  const add = (headers: Headers, qty: number) =>
    request(app.server).post('/api/cart/items').set(headers).send({ productId, qty }).expect(200);
  const apply = (headers: Headers, code: string) =>
    request(app.server).post('/api/cart/coupon').set(headers).send({ code });
  const cartOf = async (headers: Headers) =>
    (await request(app.server).get('/api/cart').set(headers).expect(200)).body.data;
  const place = (headers: Headers, expectedTotal: number) =>
    request(app.server).post('/api/orders').set(headers).send({ address: ADDRESS, expectedTotal });

  it('takes a percentage off, up to a limit, in any letter case', async () => {
    const guest = { 'x-cart-id': guestId() };
    const { code } = await createCoupon({ value: 15, maxDiscount: 20 });
    expect((await apply(guest, code).expect(400)).body.message).toBe('Your cart is empty');
    await add(guest, 2);
    const cart = (await apply(guest, ` ${code.toLowerCase()} `).expect(200)).body.data;
    expect(cart).toMatchObject({ subtotal: 100, discount: 15, total: 85, coupon: { code, problem: null } });
    await add(guest, 2);
    expect(await cartOf(guest)).toMatchObject({ subtotal: 200, discount: 20, total: 180 });

    const without = await request(app.server).delete('/api/cart/coupon').set(guest).expect(200);
    expect(without.body.data).toMatchObject({ discount: 0, coupon: null, total: 200 });
  });

  it('an amount off never goes below zero', async () => {
    const guest = { 'x-cart-id': guestId() };
    const { code } = await createCoupon({ type: 'FIXED', value: 500 });
    await add(guest, 2);
    expect((await apply(guest, code).expect(200)).body.data).toMatchObject({ discount: 100, total: 0 });
  });

  it('says why a code does not work, and keeps the one that does', async () => {
    const guest = { 'x-cart-id': guestId() };
    await add(guest, 2);
    const good = await createCoupon();
    await apply(guest, good.code).expect(200);

    const day = 24 * 60 * 60 * 1000;
    const refused: Array<[string, string]> = [
      ['NOPE', 'This code is not valid'],
      [(await createCoupon({ isActive: false })).code, 'This code is not valid'],
      [(await createCoupon({ startsAt: new Date(Date.now() + day) })).code, 'This code is not valid'],
      [(await createCoupon({ expiresAt: new Date(Date.now() - day) })).code, 'This code has expired'],
      [(await createCoupon({ minSubtotal: 120 })).code, 'Add items for $20.00 more to use this code'],
    ];
    for (const [code, message] of refused) {
      expect((await apply(guest, code).expect(400)).body.message).toBe(message);
    }
    expect((await cartOf(guest)).coupon.code).toBe(good.code);
  });

  it('a coupon that stops working is noticed before ordering', async () => {
    const auth = await customer();
    const coupon = await createCoupon({ minSubtotal: 100 });
    await add(auth, 2);
    await apply(auth, coupon.code).expect(200);
    await prisma.coupon.update({ where: { id: coupon.id }, data: { isActive: false } });
    expect((await place(auth, 90).expect(409)).body.code).toBe('PRICE_CHANGED');
    expect(await cartOf(auth)).toMatchObject({ discount: 0, total: 100, coupon: { problem: 'This code is not valid' } });
    const order = (await place(auth, 100).expect(201)).body.data;
    expect(order).toMatchObject({ discount: 0, couponCode: null, total: 100 });
  });

  it('the order keeps the discount; the coupon leaves the cart', async () => {
    const auth = await customer();
    const { code, id } = await createCoupon();
    await add(auth, 2);
    await apply(auth, code).expect(200);
    const order = (await place(auth, 90).expect(201)).body.data;
    expect(order).toMatchObject({ subtotal: 100, discount: 10, couponCode: code, total: 90 });
    expect(sentMail.at(-1)?.text).toContain(`Coupon ${code}: -$10.00`);
    expect((await cartOf(auth)).coupon).toBeNull();

    await prisma.coupon.delete({ where: { id } });
    const later = await request(app.server).get(`/api/orders/${order.orderNumber}`).set(auth).expect(200);
    expect(later.body.data).toMatchObject({ discount: 10, couponCode: code, total: 90 });
  });

  it('once per customer, and cancelling gives it back', async () => {
    const auth = await customer();
    const { code } = await createCoupon({ perCustomerLimit: 1 });
    await add(auth, 2);
    await apply(auth, code).expect(200);
    const { orderNumber } = (await place(auth, 90).expect(201)).body.data;

    // As a visitor it still looks fine; signing in shows that it was used.
    const visitor = { 'x-cart-id': guestId() };
    await add(visitor, 2);
    await apply(visitor, code).expect(200);
    const merged = await request(app.server).post('/api/cart/merge').set({ ...auth, ...visitor }).expect(200);
    expect(merged.body.data.coupon).toMatchObject({ code, problem: 'You have already used this code' });

    await request(app.server).post(`/api/orders/${orderNumber}/cancel`).set(auth).expect(200);
    expect(await cartOf(auth)).toMatchObject({ discount: 10, coupon: { problem: null } });
  });

  it('the last use goes to one order only', async () => {
    const { code } = await createCoupon({ usageLimit: 1 });
    const buyers = await Promise.all([customer(), customer(), customer()]);
    for (const auth of buyers) {
      await add(auth, 2);
      await apply(auth, code).expect(200);
    }
    const results = await Promise.all(buyers.map((auth) => place(auth, 90)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    const loser = buyers[results.findIndex((r) => r.status === 409)];
    expect((await cartOf(loser)).coupon.problem).toBe('This code has been used up');
  });

  it('admin: add, change, count uses and delete', async () => {
    const admin = bearer((await signInAdmin(app)).accessToken);
    const url = '/api/admin/coupons';
    const body = {
      code: 'onam-20',
      type: 'PERCENT',
      value: 20,
      maxDiscount: null,
      minSubtotal: 0,
      startsAt: null,
      expiresAt: null,
      usageLimit: null,
      perCustomerLimit: 1,
      isActive: true,
    };
    const post = (data: object) => request(app.server).post(url).set(admin).send({ ...body, ...data });
    const { id } = (await post({}).expect(201)).body.data;
    await post({}).expect(409);
    await post({ code: 'X' }).expect(400);
    await post({ code: 'TOO-MUCH', value: 101 }).expect(400);
    await post({ code: 'BACKWARDS', startsAt: '2027-02-01T00:00:00Z', expiresAt: '2027-01-01T00:00:00Z' }).expect(400);

    const auth = await customer();
    await add(auth, 2);
    await apply(auth, 'ONAM-20').expect(200);
    await place(auth, 80).expect(201);
    const list = (await request(app.server).get(url).set(admin).expect(200)).body.data;
    expect(list.find((c: { id: string }) => c.id === id)).toMatchObject({ code: 'ONAM-20', usedCount: 1 });

    const patch = (data: object) => request(app.server).patch(`${url}/${id}`).set(admin).send(data);
    await patch({ value: 101 }).expect(400);
    await patch({ expiresAt: '2027-01-31T18:29:59.999Z' }).expect(200);
    const log = await request(app.server).get('/api/admin/activity?area=coupons').set(admin).expect(200);
    expect(log.body.data[0]).toMatchObject({
      action: 'coupons.update',
      target: 'ONAM-20',
      changes: [{ field: 'expiresAt', from: '', to: '2027-01-31T18:29:59.999Z' }],
    });
    await request(app.server).delete(`${url}/${id}`).set(admin).expect(200);
    await patch({ value: 5 }).expect(404);
  });
});
