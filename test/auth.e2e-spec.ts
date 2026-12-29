import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import { registerCustomer } from './helpers/fixtures';

describe('Customer accounts', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
  });
  afterAll(() => app.close());

  it('registers, signs in and never returns the password hash', async () => {
    const session = await registerCustomer(app);
    const res = await request(app.server)
      .post('/api/auth/login')
      .send({ email: session.user.email.toUpperCase(), password: 'Sunny-Day-42' })
      .expect(200);
    expect(res.body.data.user).toEqual({
      id: session.user.id,
      email: session.user.email,
      name: 'Test Shopper',
      phone: null,
    });
  });

  it('refuses a taken email, a weak password and a wrong password', async () => {
    const { user } = await registerCustomer(app);
    const send = (path: string, body: object) =>
      request(app.server).post(`/api/auth/${path}`).send(body);
    await send('register', { name: 'A', email: user.email, password: 'Sunny-Day-42' }).expect(409);
    const weak = await send('register', { name: 'A', email: 'a@example.com', password: 'short' }).expect(400);
    expect(weak.body.message).toBe('Password must be at least 8 characters');
    await send('login', { email: user.email, password: 'wrong-password' }).expect(401);
    await send('login', { email: 'nobody@example.com', password: 'wrong-password' }).expect(401);
  });

  it('a refresh token works once, and not after signing out', async () => {
    const { refreshToken } = await registerCustomer(app);
    const refresh = (token: string) =>
      request(app.server).post('/api/auth/refresh').send({ refreshToken: token });
    const next = (await refresh(refreshToken).expect(200)).body.data.refreshToken;
    await refresh(refreshToken).expect(401);
    await request(app.server).post('/api/auth/logout').send({ refreshToken: next }).expect(200);
    await refresh(next).expect(401);
  });

  it('a blocked customer’s token stops working', async () => {
    const { accessToken, user } = await registerCustomer(app);
    const me = () => request(app.server).get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);
    await me().expect(200);
    await prisma.user.update({ where: { id: user.id }, data: { status: 'BLOCKED' } });
    await me().expect(403);
  });

  it('limits password guesses per account', async () => {
    const { user } = await registerCustomer(app);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i += 1) {
      const res = await request(app.server)
        .post('/api/auth/login')
        .set('x-test-rate-limit', 'on')
        .send({ email: user.email, password: 'wrong-password' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
