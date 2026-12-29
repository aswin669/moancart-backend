import { exec } from 'child_process';
import path from 'path';
import { promisify } from 'util';

import type { Config } from 'jest';
import dotenv from 'dotenv';

import { workerDatabaseUrl } from './helpers/worker-db';

const run = promisify(exec);

export default async function globalSetup(config: { maxWorkers: NonNullable<Config['maxWorkers']> }) {
  dotenv.config({ path: path.resolve(process.cwd(), '.env.test'), override: true });
  const migrate = (id: number) => {
    const url = workerDatabaseUrl(String(id));
    // Both: Prisma would take a missing one from .env, the real database.
    return run('pnpm exec prisma migrate deploy', {
      env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
    });
  };
  // The first run also creates the database, which must not happen twice at once.
  await migrate(1);
  await Promise.all(
    Array.from({ length: Number(config.maxWorkers) - 1 }, (_, i) => migrate(i + 2)),
  );
}
