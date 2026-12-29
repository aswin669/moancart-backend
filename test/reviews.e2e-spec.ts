import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import {
  ADDRESS,
  createCategory,
  createProduct,
  registerCustomer,
  signInAdmin,
} from './helpers/fixtures';

type Headers = Record<string, string>;

describe('Reviews', () => {
  let app: TestApp;
  let categoryId: string;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
    categoryId = (await createCategory()).id;
  });
  afterAll(() => app.close());

  const bearer = (token: string): Headers => ({ Authorization: `Bearer ${token}` });

  /** A customer who has ordered the product, delivered or not. */
  async function buyer(productId: string, status: 'DELIVERED' | 'SHIPPED' = 'DELIVERED') {
    const auth = bearer((await registerCustomer(app)).accessToken);
    await request(app.server).post('/api/cart/items').set(auth).send({ productId, qty: 1 }).expect(200);
    const order = await request(app.server)
      .post('/api/orders')
      .set(auth)
      .send({ address: ADDRESS, expectedTotal: 100 })
      .expect(201);
    await prisma.order.update({ where: { id: order.body.data.id }, data: { status } });
    return auth;
  }
  const newProduct = async () => (await createProduct(categoryId, { price: 100 })).id;
  const write = (auth: Headers, body: object) => request(app.server).post('/api/reviews').set(auth).send(body);
  const list = async (productId: string, page = 1) =>
    (await request(app.server).get(`/api/reviews?productId=${productId}&page=${page}`).expect(200)).body.data;
  const mine = async (auth: Headers, productId: string) =>
    (await request(app.server).get(`/api/reviews/mine?productId=${productId}`).set(auth).expect(200)).body.data;
  const shown = (id: string) => prisma.product.findUniqueOrThrow({ where: { id } });

  it('only customers who have received the product may write', async () => {
    const productId = await newProduct();
    await write({}, { productId, rating: 5 }).expect(401);
    const stranger = bearer((await registerCustomer(app)).accessToken);
    await write(stranger, { productId, rating: 5 }).expect(403);
    const waiting = await buyer(productId, 'SHIPPED');
    await write(waiting, { productId, rating: 5 }).expect(403);
    expect(await mine(waiting, productId)).toEqual({ canReview: false, review: null });

    const auth = await buyer(productId);
    expect(await mine(auth, productId)).toEqual({ canReview: true, review: null });
    for (const rating of [0, 6, 4.5, undefined]) await write(auth, { productId, rating }).expect(400);
    await write(auth, { productId, rating: 5, comment: ' Great sound ' }).expect(200);
    const page = await list(productId);
    expect(page.items).toEqual([expect.objectContaining({ rating: 5, comment: 'Great sound', author: 'Test S.' })]);
    expect(JSON.stringify(page)).not.toContain('@');
  });

  it('one review each, which can be changed and deleted', async () => {
    const productId = await newProduct();
    const [first, second] = await Promise.all([buyer(productId), buyer(productId)]);
    await Promise.all([
      write(first, { productId, rating: 5 }).expect(200),
      write(second, { productId, rating: 2, comment: 'Broke' }).expect(200),
    ]);
    expect(await shown(productId)).toMatchObject({ reviewCount: 2 });
    expect((await shown(productId)).rating.toNumber()).toBe(3.5);

    await write(second, { productId, rating: 4, comment: '' }).expect(200);
    expect((await list(productId)).summary).toEqual({ average: 4.5, count: 2, stars: [0, 0, 0, 1, 1] });
    const { slug } = await shown(productId);
    const product = await request(app.server).get(`/api/products/${slug}`).expect(200);
    expect(product.body.data).toMatchObject({ rating: 4.5, reviewCount: 2 });

    await request(app.server).delete(`/api/reviews/mine?productId=${productId}`).set(first).expect(200);
    expect((await list(productId)).summary).toMatchObject({ average: 4, count: 1 });
  });

  it('staff can hide a review; changing it does not bring it back', async () => {
    const productId = await newProduct();
    const auth = await buyer(productId);
    await write(auth, { productId, rating: 1, comment: 'Rude words' }).expect(200);
    const admin = bearer((await signInAdmin(app, 'CATALOG')).accessToken);
    const found = await request(app.server).get('/api/admin/reviews?search=RUDE&rating=1&isHidden=false').set(admin).expect(200);
    expect(found.body.meta.total).toBe(1);
    const { id } = found.body.data[0];
    const hide = (isHidden: boolean) =>
      request(app.server).patch(`/api/admin/reviews/${id}`).set(admin).send({ isHidden });

    await hide(true).expect(200);
    await write(auth, { productId, rating: 1, comment: 'More rude words' }).expect(200);
    expect(await list(productId)).toMatchObject({ items: [], summary: { average: 0, count: 0 } });
    expect(await shown(productId)).toMatchObject({ reviewCount: 0 });
    expect((await mine(auth, productId)).review).toMatchObject({ isHidden: true });

    await hide(false).expect(200);
    expect((await list(productId)).summary.count).toBe(1);
    await request(app.server).patch(`/api/admin/reviews/${productId}`).set(admin).send({ isHidden: true }).expect(404);
  });
});
