import crypto from 'crypto';

import type { AdminRole, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';

import { prisma } from '../../src/infrastructure/prisma';
import type { TestApp } from './build-app';

const suffix = () => crypto.randomBytes(4).toString('hex');

export const guestId = () => `guest-${crypto.randomUUID()}`;

export async function createCategory(data: Partial<Prisma.CategoryCreateInput> = {}) {
  return prisma.category.create({
    data: { name: 'Electronics', slug: `electronics-${suffix()}`, ...data },
  });
}

export async function createProduct(
  categoryId: string,
  {
    sizes,
    ...data
  }: Partial<Omit<Prisma.ProductUncheckedCreateInput, 'sizes'>> & {
    sizes?: Record<string, number>;
  } = {},
) {
  const s = suffix();
  const inSizes = Object.entries(sizes ?? {});
  return prisma.product.create({
    data: {
      categoryId,
      name: `Product ${s}`,
      slug: `product-${s}`,
      sku: `SKU-${s}`,
      price: 20,
      stock: sizes ? inSizes.reduce((sum, [, stock]) => sum + stock, 0) : 10,
      image: '/products/x.webp',
      ...data,
      sizes: { create: inSizes.map(([size, stock], position) => ({ size, stock, position })) },
    },
  });
}

export async function createCoupon(data: Partial<Prisma.CouponCreateInput> = {}) {
  return prisma.coupon.create({
    data: { code: `C-${suffix().toUpperCase()}`, type: 'PERCENT', value: 10, ...data },
  });
}

export async function registerCustomer(app: TestApp) {
  const email = `shopper-${suffix()}@example.com`;
  const res = await request(app.server)
    .post('/api/auth/register')
    .send({ name: 'Test Shopper', email, password: 'Sunny-Day-42' })
    .expect(201);
  return res.body.data as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string };
  };
}

export const ADMIN_PASSWORD = 'Quiet-River-77';

export async function signInAdmin(app: TestApp, role: AdminRole = 'OWNER') {
  const email = `staff-${suffix()}@example.com`;
  await prisma.adminUser.create({
    data: { email, name: 'Test Admin', role, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 4) },
  });
  const res = await request(app.server)
    .post('/api/admin/auth/login')
    .send({ email, password: ADMIN_PASSWORD })
    .expect(200);
  return res.body.data as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string };
  };
}

export const ADDRESS = {
  name: 'Test Shopper',
  phone: '9876543210',
  line1: '1 Test Street',
  city: 'Kochi',
  state: 'Kerala',
  postalCode: '682001',
  country: 'India',
};
