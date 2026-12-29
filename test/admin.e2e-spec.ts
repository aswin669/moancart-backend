import fs from 'fs';
import path from 'path';

import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import {
  ADDRESS,
  ADMIN_PASSWORD,
  createCategory,
  createProduct,
  registerCustomer,
  signInAdmin,
} from './helpers/fixtures';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Admin', () => {
  let app: TestApp;
  let categoryId: string;
  let admin: Record<string, string>;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
    categoryId = (await createCategory()).id;
    admin = bearer((await signInAdmin(app)).accessToken);
  });
  afterAll(() => app.close());

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const get = (url: string) => request(app.server).get(`/api/admin${url}`).set(admin);
  const post = (url: string, body: object) =>
    request(app.server).post(`/api/admin${url}`).set(admin).send(body);
  const patch = (url: string, body: object) =>
    request(app.server).patch(`/api/admin${url}`).set(admin).send(body);
  const del = (url: string) => request(app.server).delete(`/api/admin${url}`).set(admin);
  const stockOf = async (id: string) =>
    (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

  async function placeOrder(productId: string, qty: number) {
    const customer = await registerCustomer(app);
    const auth = bearer(customer.accessToken);
    const cart = await request(app.server)
      .post('/api/cart/items')
      .set(auth)
      .send({ productId, qty })
      .expect(200);
    const order = await request(app.server)
      .post('/api/orders')
      .set(auth)
      .send({ address: ADDRESS, paymentMethod: 'COD', expectedTotal: cart.body.data.total })
      .expect(201);
    return { customer, auth, order: order.body.data };
  }

  const newProduct = (data: object = {}) => ({
    categoryId,
    name: 'Blue Check Shirt',
    description: '',
    price: 25.5,
    oldPrice: null,
    stock: 8,
    status: 'Active',
    isDeal: false,
    isFeatured: false,
    image: '/products/x.webp',
    gallery: [],
    specs: { Fabric: 'Cotton' },
    sizes: [],
    ...data,
  });

  it('every admin address refuses visitors and customers', async () => {
    const { accessToken } = await registerCustomer(app);
    const id = categoryId;
    const routes: Array<['get' | 'post' | 'patch' | 'delete', string]> = [
      ['get', '/dashboard'],
      ['get', '/products'],
      ['get', `/products/${id}`],
      ['post', '/products'],
      ['patch', `/products/${id}`],
      ['delete', `/products/${id}`],
      ['get', '/categories'],
      ['post', '/categories'],
      ['patch', `/categories/${id}`],
      ['delete', `/categories/${id}`],
      ['get', '/banners'],
      ['post', '/banners'],
      ['patch', `/banners/${id}`],
      ['delete', `/banners/${id}`],
      ['get', '/coupons'],
      ['post', '/coupons'],
      ['patch', `/coupons/${id}`],
      ['delete', `/coupons/${id}`],
      ['get', '/reviews'],
      ['patch', `/reviews/${id}`],
      ['get', '/orders'],
      ['get', '/orders/X'],
      ['patch', '/orders/X/status'],
      ['patch', `/orders/X/items/${id}/supplier`],
      ['patch', '/orders/X/tracking'],
      ['get', '/returns'],
      ['patch', `/returns/${id}`],
      ['get', '/reports/profit'],
      ['get', '/store'],
      ['patch', '/store'],
      ['get', '/customers'],
      ['patch', `/customers/${id}/status`],
      ['get', '/notifications'],
      ['post', '/notifications'],
      ['delete', `/notifications/${id}`],
      ['post', '/upload'],
      ['post', '/upload/video'],
      ['post', '/auth/change-password'],
      ['get', '/auth/me'],
      ['get', '/team'],
      ['post', '/team'],
      ['patch', `/team/${id}`],
      ['post', `/team/${id}/reset-password`],
      ['get', '/activity'],
    ];
    for (const [method, url] of routes) {
      const visitor = await request(app.server)[method](`/api/admin${url}`);
      expect([url, visitor.status]).toEqual([url, 401]);
      const asCustomer = request(app.server)[method](`/api/admin${url}`);
      const customer = await asCustomer.set(bearer(accessToken));
      expect([url, customer.status]).toEqual([url, 403]);
    }
    await request(app.server).get('/api/orders').set(admin).expect(401);
  });

  it('sign in, rotation, password change and switching an admin off', async () => {
    const session = await signInAdmin(app);
    const auth = (url: string, body: object, headers = {}) =>
      request(app.server).post(`/api/admin/auth${url}`).set(headers).send(body);
    await auth('/login', { email: session.user.email, password: 'wrong' }).expect(401);

    const next = await auth('/refresh', { refreshToken: session.refreshToken }).expect(200);
    await auth('/refresh', { refreshToken: session.refreshToken }).expect(401);

    const headers = bearer(next.body.data.accessToken);
    const newPassword = 'Calm-Forest-88';
    await auth('/change-password', { currentPassword: 'wrong', newPassword }, headers).expect(400);
    const changed = await auth(
      '/change-password',
      { currentPassword: ADMIN_PASSWORD, newPassword },
      headers,
    ).expect(200);
    await auth('/refresh', { refreshToken: next.body.data.refreshToken }).expect(401);
    await auth('/login', { email: session.user.email, password: ADMIN_PASSWORD }).expect(401);
    await auth('/login', { email: session.user.email, password: newPassword }).expect(200);

    await prisma.adminUser.update({
      where: { id: session.user.id },
      data: { isActive: false },
    });
    await request(app.server)
      .get('/api/admin/dashboard')
      .set(bearer(changed.body.data.accessToken))
      .expect(401);
    await auth('/refresh', { refreshToken: changed.body.data.refreshToken }).expect(401);
  });

  it('products: add, find, change and delete', async () => {
    const first = (await post('/products', newProduct()).expect(201)).body.data;
    expect(first).toMatchObject({
      slug: 'blue-check-shirt',
      description: null,
      status: 'Active',
    });
    expect(first.sku).toMatch(/^MC-/);
    const second = (await post('/products', newProduct({ status: 'Draft' })).expect(201)).body.data;
    expect(second.slug).toMatch(/^blue-check-shirt-/);
    await post('/products', newProduct({ sku: first.sku })).expect(409);
    await post('/products', newProduct({ oldPrice: 20 })).expect(400);
    await post('/products', newProduct({ image: 'javascript:alert(1)' })).expect(400);
    await post('/products', newProduct({ price: 1.234 })).expect(400);
    await post('/products', newProduct({ price: 19.99 })).expect(201);

    const drafts = await get('/products?search=check%20SHIRT&status=Draft').expect(200);
    expect(drafts.body.data.map((p: { id: string }) => p.id)).toEqual([second.id]);
    expect(drafts.body.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    await request(app.server).get(`/api/products/${second.slug}`).expect(404);

    const changed = await patch(`/products/${second.id}`, { name: 'New name', status: 'Active' });
    expect(changed.body.data).toMatchObject({ name: 'New name', slug: second.slug, stock: 8 });
    await patch(`/products/${first.id}`, { oldPrice: 10 }).expect(400);
    await request(app.server).get(`/api/products/${second.slug}`).expect(200);

    await del(`/products/${second.id}`).expect(200);
    await get(`/products/${second.id}`).expect(404);
    await del(`/products/${second.id}`).expect(404);
  });

  it('a form opened before a sale does not overwrite the stock', async () => {
    const product = await createProduct(categoryId, { stock: 10 });
    await placeOrder(product.id, 3);
    const stale = await patch(`/products/${product.id}`, { stock: 20, expectedStock: 10 }).expect(409);
    expect(stale.body.details).toEqual({ stock: 7, sizes: [] });
    expect(await stockOf(product.id)).toBe(7);
    await patch(`/products/${product.id}`, { stock: 20, expectedStock: 7 }).expect(200);
    expect(await stockOf(product.id)).toBe(20);
  });

  it('sizes: each has its stock, and sales made meanwhile are not overwritten', async () => {
    const sizes = [{ name: 'M', stock: 2 }, { name: 'L', stock: 3 }];
    await post('/products', newProduct({ sizes: [...sizes, { name: 'm', stock: 1 }] })).expect(400);
    await post('/products', newProduct({ stock: undefined })).expect(400);
    const product = (await post('/products', newProduct({ sizes })).expect(201)).body.data;
    expect(product).toMatchObject({ sizes, stock: 5 });
    await patch(`/products/${product.id}`, { stock: 50 }).expect(400);

    // One M sold and one L returned: the total is the same, the sizes are not.
    await prisma.productSize.updateMany({ where: { productId: product.id, size: 'M' }, data: { stock: 1 } });
    await prisma.productSize.updateMany({ where: { productId: product.id, size: 'L' }, data: { stock: 4 } });
    const next = [{ name: 'XL', stock: 7 }, { name: 'M', stock: 0 }];
    const stale = await patch(`/products/${product.id}`, { sizes: next, expectedSizes: sizes }).expect(409);
    const now = [{ name: 'M', stock: 1 }, { name: 'L', stock: 4 }];
    expect(stale.body.details).toEqual({ stock: 5, sizes: now });
    const saved = await patch(`/products/${product.id}`, { sizes: next, expectedSizes: now }).expect(200);
    expect(saved.body.data).toMatchObject({ sizes: next, stock: 7 });

    const low = (await get('/products?stock=low&limit=100').expect(200)).body.data;
    expect(low.map((p: { id: string }) => p.id)).toContain(product.id);
    const { lowStock } = (await get('/dashboard').expect(200)).body.data;
    expect(lowStock).toContainEqual(expect.objectContaining({ id: product.id, soldOutSizes: ['M'] }));

    const without = await patch(`/products/${product.id}`, { sizes: [] }).expect(200);
    expect(without.body.data).toMatchObject({ sizes: [], stock: 7 });
  });

  it('categories: hidden ones leave the shop, used ones cannot be deleted', async () => {
    const body = { name: 'Garden', icon: null, description: '', status: 'Active', sortOrder: 9 };
    const garden = (await post('/categories', body).expect(201)).body.data;
    const product = await createProduct(garden.id);
    await del(`/categories/${garden.id}`).expect(409);

    const names = async () =>
      (await request(app.server).get('/api/categories')).body.data.map(
        (c: { name: string }) => c.name,
      );
    expect(await names()).toContain('Garden');
    await patch(`/categories/${garden.id}`, { status: 'Inactive' }).expect(200);
    expect(await names()).not.toContain('Garden');

    await del(`/products/${product.id}`).expect(200);
    await del(`/categories/${garden.id}`).expect(200);
    await patch(`/categories/${garden.id}`, { name: 'X' }).expect(404);
  });

  it('banners and store-wide messages', async () => {
    const body = {
      eyebrow: '',
      title: 'Summer',
      subtitle: 'Save today',
      ctaLabel: 'Shop',
      ctaLink: '/shop',
      image: '/banners/x.webp',
      isActive: true,
      sortOrder: 1,
    };
    await post('/banners', { ...body, ctaLink: '//evil.example' }).expect(400);
    const banner = (await post('/banners', body).expect(201)).body.data;
    const shown = async () =>
      (await request(app.server).get('/api/home')).body.data.banners.map(
        (b: { id: string }) => b.id,
      );
    expect(await shown()).toContain(banner.id);
    await patch(`/banners/${banner.id}`, { isActive: false }).expect(200);
    expect(await shown()).not.toContain(banner.id);
    await del(`/banners/${banner.id}`).expect(200);
    await del(`/banners/${banner.id}`).expect(404);

    const note = await post('/notifications', { title: 'Sale', body: 'Today', link: '' }).expect(201);
    const seen = async () =>
      (await request(app.server).get('/api/notifications')).body.data.length;
    expect(await seen()).toBe(1);
    await del(`/notifications/${note.body.data.id}`).expect(200);
    expect(await seen()).toBe(0);
  });

  it('product video: real videos only, seekable, shown in the shop and removable', async () => {
    const send = (buffer: Buffer) =>
      request(app.server).post('/api/admin/upload/video').set(admin).attach('file', buffer, 'x.mp4');
    const mp4 = Buffer.concat([
      Buffer.from('00000018', 'hex'),
      Buffer.from('ftypisom'),
      Buffer.alloc(6 * 1024 * 1024),
    ]);
    const { url } = (await send(mp4).expect(201)).body.data;
    const { pathname } = new URL(url);
    const part = await request(app.server).get(pathname).set('Range', 'bytes=0-9').expect(206);
    expect(part.headers['content-type']).toBe('video/mp4');
    fs.unlinkSync(path.resolve('uploads-test', path.basename(pathname)));

    await send(PNG).expect(400);
    await send(Buffer.concat([Buffer.alloc(4), Buffer.from('ftypqt  ')])).expect(400);
    await send(Buffer.concat([mp4, Buffer.alloc(45 * 1024 * 1024)])).expect(413);

    const gallery = ['/products/a.webp', '/products/b.webp', '/products/c.webp', '/products/d.webp'];
    const product = (await post('/products', newProduct({ gallery, video: url })).expect(201)).body.data;
    const inShop = async () =>
      (await request(app.server).get(`/api/products/${product.slug}`).expect(200)).body.data;
    expect(await inShop()).toMatchObject({ gallery, video: url });
    await patch(`/products/${product.id}`, { video: '/x.html' }).expect(400);
    await patch(`/products/${product.id}`, { video: null }).expect(200);
    expect((await inShop()).video).toBeNull();
  });

  it('orders: move on step by step and tell the customer', async () => {
    const product = await createProduct(categoryId, { stock: 5 });
    const { auth, order } = await placeOrder(product.id, 2);
    const url = `/orders/${order.orderNumber}`;
    const opened = await get(url).expect(200);
    expect(opened.body.data).toMatchObject({
      status: 'PENDING',
      nextStatuses: ['CONFIRMED', 'CANCELLED'],
      customer: { name: 'Test Shopper' },
    });
    await patch(`${url}/status`, { status: 'DELIVERED' }).expect(409);
    for (const status of ['CONFIRMED', 'SHIPPED', 'DELIVERED']) {
      const res = await patch(`${url}/status`, { status }).expect(200);
      expect(res.body.data.status).toBe(status);
    }
    await patch(`${url}/status`, { status: 'CANCELLED' }).expect(409);
    expect(await stockOf(product.id)).toBe(3);
    const notes = await request(app.server).get('/api/notifications').set(auth).expect(200);
    expect(notes.body.data.map((n: { title: string }) => n.title)).toEqual(
      expect.arrayContaining(['Order confirmed', 'Order shipped', 'Order delivered']),
    );

    const found = await get(`/orders?search=${order.orderNumber.toLowerCase()}&status=DELIVERED`);
    expect(found.body.meta.total).toBe(1);
    await get('/orders/NOPE').expect(404);
  });

  it('reselling: cost and supplier order are kept for staff, never shown to customers', async () => {
    const supplierUrl = 'https://www.meesho.com/s/p/secret-link';
    await post('/products', newProduct({ supplierUrl: 'javascript:alert(1)' })).expect(400);
    const product = (
      await post('/products', newProduct({ price: 100, supplierUrl, costPrice: 61.5 })).expect(201)
    ).body.data;
    expect(product).toMatchObject({ supplierUrl, costPrice: 61.5 });

    const { auth, order } = await placeOrder(product.id, 2);
    await patch(`/products/${product.id}`, { costPrice: 70 }).expect(200);
    const before = (await get(`/orders/${order.orderNumber}`).expect(200)).body.data;
    expect(before.items[0]).toMatchObject({ supplierUrl, costPrice: 61.5, supplierOrderNumber: null });

    const url = `/orders/${order.orderNumber}/items/${order.items[0].id}/supplier`;
    const noted = await patch(url, { supplierOrderNumber: ' 12345_1 ', costPrice: 65 }).expect(200);
    expect(noted.body.data.items[0]).toMatchObject({ supplierOrderNumber: '12345_1', costPrice: 65 });
    const other = (await placeOrder(product.id, 1)).order;
    await patch(`/orders/${other.orderNumber}/items/${order.items[0].id}/supplier`, {
      supplierOrderNumber: 'X',
      costPrice: null,
    }).expect(404);
    const log = await get('/activity?area=orders').expect(200);
    expect(log.body.data[0]).toMatchObject({ action: 'orders.supplier', target: order.orderNumber });

    await request(app.server).post('/api/wishlist/toggle').set(auth).send({ productId: product.id }).expect(200);
    await request(app.server).post('/api/cart/items').set(auth).send({ productId: product.id }).expect(200);
    for (const path of [
      `/products/${product.slug}`,
      '/products?limit=60',
      '/home',
      '/cart',
      '/wishlist',
      '/orders',
      `/orders/${order.orderNumber}`,
      '/notifications',
    ]) {
      const { text } = await request(app.server).get(`/api${path}`).set(auth).expect(200);
      expect([path, /supplier|costPrice|secret-link|12345_1/i.test(text)]).toEqual([path, false]);
    }
    expect(JSON.stringify(order)).not.toMatch(/supplier|costPrice/i);
  });

  it('cancelling returns the stock exactly once, whoever cancels', async () => {
    const product = await createProduct(categoryId, { stock: 5 });
    const { auth, order } = await placeOrder(product.id, 4);
    expect(await stockOf(product.id)).toBe(1);
    const results = await Promise.all([
      patch(`/orders/${order.orderNumber}/status`, { status: 'CANCELLED' }),
      patch(`/orders/${order.orderNumber}/status`, { status: 'CANCELLED' }),
      request(app.server).post(`/api/orders/${order.orderNumber}/cancel`).set(auth),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await stockOf(product.id)).toBe(5);
  });

  it('customers: spending, and blocking works at once', async () => {
    const product = await createProduct(categoryId, { price: 100 });
    const { customer, auth, order } = await placeOrder(product.id, 1);
    const find = async () =>
      (await get(`/customers?search=${customer.user.email}`).expect(200)).body.data[0];
    expect(await find()).toMatchObject({ orderCount: 1, totalSpent: order.total, status: 'ACTIVE' });
    expect(JSON.stringify(await find())).not.toContain('passwordHash');

    await patch(`/customers/${customer.user.id}/status`, { status: 'BLOCKED' }).expect(200);
    await request(app.server).get('/api/orders').set(auth).expect((res) => {
      expect([401, 403]).toContain(res.status);
    });
    await patch(`/customers/${customer.user.id}/status`, { status: 'ACTIVE' }).expect(200);
    await request(app.server).get('/api/orders').set(auth).expect(200);

    await patch(`/orders/${order.orderNumber}/status`, { status: 'CANCELLED' }).expect(200);
    expect(await find()).toMatchObject({ orderCount: 1, totalSpent: 0 });
  });

  it('dashboard: days start at midnight in the store, cancelled orders are left out', async () => {
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    const { user } = await registerCustomer(app);
    // Midnight today in India (+05:30), as a UTC moment.
    const offset = 5.5 * 3_600_000;
    const day = 86_400_000;
    const midnight = Math.floor((Date.now() + offset) / day) * day - offset;
    const order = (n: number, at: number, total: number, status: 'PENDING' | 'CANCELLED' = 'PENDING') =>
      prisma.order.create({
        data: {
          ...ADDRESS,
          orderNumber: `T-${n}`,
          userId: user.id,
          paymentMethod: 'COD',
          subtotal: total,
          shippingFee: 0,
          total,
          status,
          createdAt: new Date(at),
        },
      });
    await order(1, midnight, 10.1);
    await order(2, midnight - 1, 20.2);
    await order(3, midnight, 99, 'CANCELLED');
    await order(4, midnight - 29 * day, 5);
    await order(5, midnight - 29 * day - 1, 1000);

    const { data } = (await get('/dashboard').expect(200)).body;
    expect(data.today).toEqual({ orders: 1, sales: 10.1 });
    expect(data.last30Days).toEqual({ orders: 3, sales: 35.3 });
    expect(data.daily).toHaveLength(30);
    expect(data.daily[29].date).toBe(new Date(midnight + offset).toISOString().slice(0, 10));
    expect(data.daily[28].sales).toBe(20.2);
    expect(data.daily[0].sales).toBe(5);
    expect(data.pendingOrders).toBe(4);
    expect(data.recentOrders).toHaveLength(5);
  });

  it('upload: real pictures only, and the picture can be opened', async () => {
    const send = (buffer: Buffer, name: string) =>
      request(app.server).post('/api/admin/upload').set(admin).attach('file', buffer, name);
    const res = await send(PNG, '../../evil.html').expect(201);
    const { pathname } = new URL(res.body.data.url);
    expect(pathname).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
    const file = await request(app.server).get(pathname).expect(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    fs.unlinkSync(path.resolve('uploads-test', path.basename(pathname)));

    await send(Buffer.from('<script>alert(1)</script>'), 'x.png').expect(400);
    await send(Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]), 'big.png').expect(413);
    await request(app.server).get('/uploads/..%2f.env').expect((r) => {
      expect(r.status).toBeGreaterThanOrEqual(400);
    });
  });
});
