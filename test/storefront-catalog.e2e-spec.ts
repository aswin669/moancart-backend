import request from 'supertest';

import { prisma } from '../src/infrastructure/prisma';
import { buildTestApp, type TestApp } from './helpers/build-app';
import { resetDatabase } from './helpers/db';
import { createCategory, createProduct } from './helpers/fixtures';

describe('Storefront catalogue', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await buildTestApp();
    await resetDatabase();
    const electronics = await createCategory({ name: 'Electronics', slug: 'electronics' });
    const hidden = await createCategory({ name: 'Old', slug: 'old', status: 'Inactive' });
    await createProduct(electronics.id, { name: 'Headphones', slug: 'headphones', price: 59.99, oldPrice: 89.99, isDeal: true });
    await createProduct(electronics.id, { name: 'Laptop', slug: 'laptop', price: 900, isFeatured: true });
    await createProduct(electronics.id, { name: 'Draft', slug: 'draft', status: 'Draft', isDeal: true, oldPrice: 50 });
    await createProduct(electronics.id, { name: 'Sold out deal', slug: 'sold-out', stock: 0, isDeal: true, oldPrice: 50 });
    await createProduct(hidden.id, { name: 'Hidden', slug: 'hidden' });
    await prisma.banner.create({
      data: { title: 'Sale', ctaLabel: 'Shop', ctaLink: '/shop', image: '/b.webp' },
    });
  });
  afterAll(() => app.close());

  const slugs = (res: request.Response) => res.body.data.map((p: { slug: string }) => p.slug);

  it('home: banners, categories with counts, only live deals', async () => {
    const { body } = await request(app.server).get('/api/home').expect(200);
    expect(body.data.banners).toHaveLength(1);
    expect(body.data.categories).toEqual([
      expect.objectContaining({ slug: 'electronics', productCount: 3 }),
    ]);
    expect(body.data.deals.map((p: { slug: string }) => p.slug)).toEqual(['headphones']);
    expect(body.data.deals[0]).toMatchObject({ price: 59.99, oldPrice: 89.99, discount: 33 });
  });

  it('hides drafts and products of inactive categories', async () => {
    const res = await request(app.server).get('/api/products?sort=price_asc').expect(200);
    expect(slugs(res)).toEqual(['sold-out', 'headphones', 'laptop']);
    expect(res.body.meta).toMatchObject({ total: 3, page: 1, totalPages: 1 });
    await request(app.server).get('/api/products/draft').expect(404);
    await request(app.server).get('/api/products/hidden').expect(404);
    await request(app.server).get('/api/categories/old').expect(404);
  });

  it('searches, filters and pages', async () => {
    expect(slugs(await request(app.server).get('/api/products?search=HEADPH'))).toEqual(['headphones']);
    expect(slugs(await request(app.server).get('/api/products?onSale=true&inStock=true'))).toEqual(['headphones']);
    expect(slugs(await request(app.server).get('/api/products?minPrice=100'))).toEqual(['laptop']);
    const page2 = await request(app.server).get('/api/products?sort=price_desc&limit=1&page=2');
    expect(slugs(page2)).toEqual(['headphones']);
    expect(page2.body.meta.totalPages).toBe(3);
  });

  it('refuses invalid filters', async () => {
    const res = await request(app.server).get('/api/products?limit=1000').expect(400);
    expect(res.body).toMatchObject({ status: 'error', code: 'BAD_REQUEST' });
  });

  it('product page comes with related products', async () => {
    const res = await request(app.server).get('/api/products/headphones').expect(200);
    expect(res.body.data.related.map((p: { slug: string }) => p.slug)).toEqual(['laptop']);
  });
});
