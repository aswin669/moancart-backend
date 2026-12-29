/** Test files run side by side, each worker in its own schema of the test database. */
export function workerDatabaseUrl(workerId: string): string {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (url.pathname !== '/moancart_test') {
    throw new Error('Tests empty the database, so they only run on moancart_test');
  }
  url.searchParams.set('schema', `worker_${workerId}`);
  return url.toString();
}
