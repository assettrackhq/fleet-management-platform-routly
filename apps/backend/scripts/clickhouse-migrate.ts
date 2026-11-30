/**
 * CLI for the ClickHouse schema. The decisions live in `lib/clickhouseMigrate.ts`,
 * which is where they can be tested.
 *
 *   pnpm --filter @routly/backend ch:migrate --status   # what is applied, what is pending
 *   pnpm --filter @routly/backend ch:migrate            # apply the pending ones
 *   pnpm --filter @routly/backend ch:migrate --dev      # raw points kept a week, not ninety days
 *
 * Idempotent, and meant to run on every deploy alongside `prisma migrate deploy`.
 * The runtime image ships this directory and `docker/clickhouse/` for exactly
 * that, so it can run from inside the container the way the Prisma migrations do.
 */
import { createClient } from '@clickhouse/client';
import { type MigrationClient, migrate, SCHEMA_DATABASE } from './lib/clickhouseMigrate.js';

const args = new Set(process.argv.slice(2));

const host = process.env.CLICKHOUSE_HOST || 'localhost';
const port = process.env.CLICKHOUSE_PORT || '8123';

const client = createClient({
  url: process.env.CLICKHOUSE_URL || `http://${host}:${port}`,
  username: process.env.CLICKHOUSE_USER || 'default',
  password: process.env.CLICKHOUSE_PASSWORD || '',
  // Not the configured database: `CREATE DATABASE` cannot run inside the
  // database it is creating, and every statement is fully qualified anyway.
  database: 'default',
  // No `async_insert` here, unlike the application's client: everything this
  // sends is DDL, and the handful of rows it writes to `schema_migrations` must
  // be durable before the next statement decides whether to run.
});

migrate(client as unknown as MigrationClient, {
  statusOnly: args.has('--status'),
  dev: args.has('--dev'),
})
  .then((result) => {
    console.log(`Applied: ${result.applied.join(', ') || 'none'}`);
    console.log(`Pending: ${result.pending.join(', ') || 'none'}`);

    const configured = process.env.CLICKHOUSE_DATABASE || SCHEMA_DATABASE;
    if (configured !== SCHEMA_DATABASE) {
      console.warn(
        `CLICKHOUSE_DATABASE is "${configured}" but the schema lives in "${SCHEMA_DATABASE}". ` +
          'The application will query a database this script does not manage — either unset it ' +
          'or rename the objects in deploy/docker/clickhouse/migrations/*.sql.'
      );
    }
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => client.close());
