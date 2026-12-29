import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

import { generatePassword } from '../src/utils/password';

/**
 * pnpm admin:create <email> [name]
 * Makes an owner with a random password, shown once. For an existing admin it
 * sets a new password and signs them out everywhere; their role stays.
 */
const prisma = new PrismaClient();

async function main() {
  const [rawEmail, ...nameParts] = process.argv.slice(2);
  const email = rawEmail?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Usage: pnpm admin:create <email> [name]');
  }
  const name = nameParts.join(' ').trim();
  const password = generatePassword();
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await prisma.adminUser.findUnique({ where: { email } });
  const admin = await prisma.adminUser.upsert({
    where: { email },
    update: { passwordHash, isActive: true, ...(name ? { name } : {}) },
    create: { email, name: name || 'Admin', passwordHash, role: 'OWNER' },
  });
  await prisma.adminRefreshToken.updateMany({
    where: { adminUserId: admin.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await prisma.adminActivity.create({
    data: {
      adminName: 'Server command',
      adminEmail: '',
      action: existing ? 'team.password' : 'team.create',
      targetId: admin.id,
      target: email,
    },
  });
  console.log(`Email:    ${email}\nPassword: ${password}`);
}

main()
  .catch((err: Error) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
