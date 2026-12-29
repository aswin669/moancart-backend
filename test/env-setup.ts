import path from 'path';

import dotenv from 'dotenv';

import { workerDatabaseUrl } from './helpers/worker-db';

dotenv.config({ path: path.resolve(process.cwd(), '.env.test'), override: true });
process.env.DATABASE_URL = workerDatabaseUrl(process.env.JEST_WORKER_ID ?? '1');
process.env.DIRECT_URL = process.env.DATABASE_URL;
