import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, sentMail, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import {
  ADDRESS,
  createCategory,
  createProduct,
  registerCustomer,
  signInAdmin,
} from './helpers/fixtures';

describe('Emails', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
  });
  beforeEach(() => {
    sentMail.length = 0;
  });
  afterAll(() => app.close());

  const auth = (path: string, body: object) =>
    request(app.server).post(`/api/auth${path}`).send(body);
  const linkToken = () =>
    /http:\/\/shop\.test\/reset-password#([0-9a-f]{64})/.exec(sentMail.at(-1)?.text ?? '')?.[1];

  it('forgotten password: the newest link works once and signs out other devices', async () => {
    const { user, refreshToken } = await registerCustomer(app);
    await auth('/forgot-password', { email: user.email.toUpperCase() }).expect(200);
    const first = linkToken();
    await auth('/forgot-password', { email: user.email }).expect(200);
    const token = linkToken();
    expect(sentMail).toHaveLength(2);
    expect(sentMail[1].to).toBe(user.email);
    expect(token).not.toBe(first);

    const password = 'Calm-Forest-88';
    await auth('/reset-password', { token: first, password }).expect(400);
    await auth('/reset-password', { token, password: 'short' }).expect(400);
    const both = await Promise.all([
      auth('/reset-password', { token, password }),
      auth('/reset-password', { token, password }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 400]);

    await auth('/refresh', { refreshToken }).expect(401);
    await auth('/login', { email: user.email, password: 'Sunny-Day-42' }).expect(401);
    await auth('/login', { email: user.email, password }).expect(200);
  });

  it('forgotten password: old links fail, strangers and blocked customers get no email', async () => {
    const { user } = await registerCustomer(app);
    await auth('/forgot-password', { email: user.email }).expect(200);
    const token = linkToken();
    await prisma.passwordResetToken.update({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await auth('/reset-password', { token, password: 'Calm-Forest-88' }).expect(400);

    sentMail.length = 0;
    await prisma.user.update({ where: { id: user.id }, data: { status: 'BLOCKED' } });
    const blocked = await auth('/forgot-password', { email: user.email }).expect(200);
    const nobody = await auth('/forgot-password', { email: 'nobody@example.com' }).expect(200);
    expect(blocked.body).toEqual(nobody.body);
    expect(sentMail).toHaveLength(0);
  });

  it('forgotten password: one inbox cannot be flooded', async () => {
    const send = (ip: number) =>
      auth('/forgot-password', { email: 'flood@example.com' })
        .set('x-test-rate-limit', 'on')
        .set('x-forwarded-for', `10.0.0.${ip}`);
    for (let i = 1; i <= 3; i++) await send(i).expect(200);
    await send(4).expect(429);
  });

  it('orders: one email for each step, with names made safe', async () => {
    const category = await createCategory();
    const product = await createProduct(category.id, { name: '<b>Lamp</b>', price: 20 });
    const { accessToken, user } = await registerCustomer(app);
    const headers = { Authorization: `Bearer ${accessToken}` };
    const place = async () => {
      const cart = await request(app.server)
        .post('/api/cart/items')
        .set(headers)
        .send({ productId: product.id, qty: 2 })
        .expect(200);
      const res = await request(app.server)
        .post('/api/orders')
        .set(headers)
        .send({ address: ADDRESS, paymentMethod: 'COD', expectedTotal: cart.body.data.total })
        .expect(201);
      return res.body.data.orderNumber as string;
    };

    const number = await place();
    expect(sentMail).toHaveLength(1);
    expect(sentMail[0]).toMatchObject({
      to: user.email,
      subject: `We have received your order (${number})`,
    });
    expect(sentMail[0].text).toContain('$45.00');
    expect(sentMail[0].text).toContain(`http://shop.test/orders/${number}`);
    expect(sentMail[0].html).not.toContain('<b>Lamp');

    const admin = { Authorization: `Bearer ${(await signInAdmin(app)).accessToken}` };
    const move = (status: string) =>
      request(app.server)
        .patch(`/api/admin/orders/${number}/status`)
        .set(admin)
        .send({ status });
    await move('SHIPPED').expect(409);
    await move('CONFIRMED').expect(200);
    await move('SHIPPED').expect(200);
    expect(sentMail.slice(1).map((m) => m.subject)).toEqual([
      `Your order is confirmed (${number})`,
      `Your order is on its way (${number})`,
    ]);

    const second = await place();
    await request(app.server).post(`/api/orders/${second}/cancel`).set(headers).expect(200);
    expect(sentMail.at(-1)?.subject).toBe(`Your order has been cancelled (${second})`);
  });
});
