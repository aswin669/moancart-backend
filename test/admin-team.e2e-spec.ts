import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import {
  ADMIN_PASSWORD,
  createCategory,
  createProduct,
  registerCustomer,
  signInAdmin,
} from './helpers/fixtures';

type Method = 'get' | 'post' | 'patch' | 'delete';

describe('Admin team, roles and activity', () => {
  let app: TestApp;
  let owner: Awaited<ReturnType<typeof signInAdmin>>;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
    owner = await signInAdmin(app);
  });
  afterAll(() => app.close());

  const call = (method: Method, url: string, token = owner.accessToken) =>
    request(app.server)[method](`/api/admin${url}`).set({ Authorization: `Bearer ${token}` });
  const log = async (query = '') => (await call('get', `/activity${query}`).expect(200)).body.data;
  const login = (email: string, password: string) =>
    request(app.server).post('/api/admin/auth/login').send({ email, password });

  it('each role reaches its own areas and nothing else', async () => {
    const id = (await createCategory()).id;
    // One address for looking and one for changing in each area.
    const areas: Record<string, Array<[Method, string]>> = {
      dashboard: [
        ['get', '/dashboard'],
        ['get', '/reports/profit'],
      ],
      store: [
        ['get', '/store'],
        ['patch', '/store'],
      ],
      ordersRead: [
        ['get', '/orders'],
        ['get', '/returns'],
      ],
      ordersWrite: [
        ['patch', '/orders/X/status'],
        ['patch', `/orders/X/items/${id}/supplier`],
        ['patch', '/orders/X/tracking'],
        ['patch', `/returns/${id}`],
      ],
      customersRead: [['get', '/customers']],
      customersWrite: [['patch', `/customers/${id}/status`]],
      catalog: [
        ['get', '/products'],
        ['post', '/products'],
        ['patch', `/products/${id}`],
        ['delete', `/products/${id}`],
        ['get', '/reviews'],
        ['patch', `/reviews/${id}`],
        ['get', '/categories'],
        ['post', '/categories'],
        ['post', '/upload'],
        ['post', '/upload/video'],
      ],
      marketing: [
        ['get', '/banners'],
        ['post', '/banners'],
        ['get', '/coupons'],
        ['post', '/coupons'],
        ['get', '/notifications'],
        ['post', '/notifications'],
      ],
      ownerOnly: [
        ['get', '/team'],
        ['post', '/team'],
        ['patch', `/team/${id}`],
        ['post', `/team/${id}/reset-password`],
        ['get', '/activity'],
      ],
    };
    const allowed = {
      OWNER: Object.keys(areas),
      MANAGER: Object.keys(areas).filter((a) => a !== 'ownerOnly'),
      ORDERS: ['ordersRead', 'ordersWrite', 'customersRead'],
      CATALOG: ['catalog', 'marketing'],
    } as const;
    for (const role of ['OWNER', 'MANAGER', 'ORDERS', 'CATALOG'] as const) {
      const { accessToken } = await signInAdmin(app, role);
      for (const [area, routes] of Object.entries(areas)) {
        for (const [method, url] of routes) {
          const { status } = await call(method, url, accessToken);
          const may = (allowed[role] as readonly string[]).includes(area);
          expect([role, method, url, status !== 403]).toEqual([role, method, url, may]);
        }
      }
    }
  });

  it('team: add, sign in, change role at once, switch off, new password', async () => {
    const body = { email: 'New.Person@example.com', name: 'New Person', role: 'CATALOG' };
    const added = (await call('post', '/team').send(body).expect(201)).body.data;
    expect(added.member).toMatchObject({ email: 'new.person@example.com', role: 'CATALOG' });
    expect(JSON.stringify(added)).not.toContain('passwordHash');
    await call('post', '/team').send(body).expect(409);
    await call('post', '/team').send({ ...body, email: 'x@example.com', role: 'KING' }).expect(400);

    const session = (await login(body.email, added.password).expect(200)).body.data;
    expect(session.user).toMatchObject({ role: 'CATALOG' });
    const url = `/team/${added.member.id}`;
    await call('get', '/orders', session.accessToken).expect(403);
    await call('patch', url).send({ role: 'ORDERS' }).expect(200);
    await call('get', '/orders', session.accessToken).expect(200);
    const me = await call('get', '/auth/me', session.accessToken).expect(200);
    expect(me.body.data.permissions).toEqual(['orders.read', 'orders.write', 'customers.read']);

    const reset = (await call('post', `${url}/reset-password`).expect(200)).body.data;
    await login(body.email, added.password).expect(401);
    await request(app.server)
      .post('/api/admin/auth/refresh')
      .send({ refreshToken: session.refreshToken })
      .expect(401);
    const again = (await login(body.email, reset.password).expect(200)).body.data;

    await call('patch', url).send({ isActive: false }).expect(200);
    await call('get', '/orders', again.accessToken).expect(401);
    await login(body.email, reset.password).expect(401);

    const entries = await log(`?search=new.person&area=team`);
    expect(entries.map((e: { action: string }) => e.action)).toEqual([
      'team.update',
      'team.password',
      'team.update',
      'team.create',
    ]);
    expect(JSON.stringify(await log())).not.toContain(reset.password);
  });

  it('an owner always remains', async () => {
    await call('patch', `/team/${owner.user.id}`).send({ role: 'MANAGER' }).expect(400);
    await call('patch', `/team/${owner.user.id}`).send({ isActive: false }).expect(400);
    await call('post', `/team/${owner.user.id}/reset-password`).expect(400);

    await prisma.adminUser.updateMany({
      where: { id: { not: owner.user.id } },
      data: { role: 'MANAGER' },
    });
    const other = await signInAdmin(app);
    const results = await Promise.all([
      call('patch', `/team/${other.user.id}`).send({ role: 'MANAGER' }),
      call('patch', `/team/${owner.user.id}`, other.accessToken).send({ role: 'MANAGER' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
    expect(await prisma.adminUser.count({ where: { role: 'OWNER', isActive: true } })).toBe(1);
    // Whoever lost, the first owner goes on with the tests below.
    await prisma.adminUser.update({ where: { id: owner.user.id }, data: { role: 'OWNER' } });
  });

  it('activity: who, what, and the old and new values', async () => {
    const category = await createCategory({ name: 'Lamps' });
    const product = await createProduct(category.id, { name: 'Desk Lamp', price: 20 });
    const url = `/products/${product.id}`;
    await call('patch', url).send({ price: 25, sizes: [{ name: 'S', stock: 4 }, { name: 'M', stock: 6 }] }).expect(200);
    await call('patch', url).send({ price: 25 }).expect(200);
    await call('patch', url).send({ oldPrice: 1 }).expect(400);
    await call('delete', url).expect(200);

    const entries = await log('?search=desk%20lamp&area=products');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ action: 'products.delete', target: 'Desk Lamp' });
    expect(entries[1]).toMatchObject({
      action: 'products.update',
      adminEmail: owner.user.email,
      changes: [
        { field: 'price', from: '20', to: '25' },
        { field: 'sizes', from: '', to: 'S: 4, M: 6' },
      ],
    });

    const { user } = await registerCustomer(app);
    await call('patch', `/customers/${user.id}/status`).send({ status: 'BLOCKED' }).expect(200);
    expect((await log(`?search=${user.email}`))[0].action).toBe('customers.block');
    const note = await call('post', '/notifications').send({ title: 'Hi', body: 'x', link: '' });
    await call('delete', `/notifications/${note.body.data.id}`).expect(200);
    expect(await log('?area=notifications')).toHaveLength(2);
  });

  it('activity: sign-ins, failed ones included, and nobody can delete entries', async () => {
    const { user } = await signInAdmin(app, 'MANAGER');
    await login(user.email, 'wrong').expect(401);
    await login('stranger@example.com', ADMIN_PASSWORD).expect(401);
    const actions = async () =>
      (await log(`?adminId=${user.id}`)).map((e: { action: string }) => e.action);
    // The failed one is written after the answer has gone out.
    for (let i = 0; i < 20 && (await actions()).length < 2; i++) {
      await new Promise((r) => setTimeout(r, 25));
    }
    expect(await actions()).toEqual(['auth.failed', 'auth.login']);
    expect(await log('?search=stranger')).toHaveLength(0);
    const [entry] = await log();
    await call('delete', `/activity/${entry.id}`).expect(404);
  });
});
