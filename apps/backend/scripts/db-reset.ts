import { execFileSync } from 'node:child_process';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

/**
 * Drops the database named by DATABASE_URL, recreates it from the baseline
 * migration and loads the reference data (device types, event vocabulary,
 * report templates):
 *
 *   pnpm --filter @routly/backend db:reset
 *
 * Dev only: refuses NODE_ENV=production and any host that is not this machine.
 * Run `db:seed` afterwards for demo data.
 */
const url = new URL(process.env.DATABASE_URL ?? '');
const database = decodeURIComponent(url.pathname.slice(1));
const local = ['localhost', '127.0.0.1', '[::1]', ''].includes(url.hostname);
if (process.env.NODE_ENV === 'production' || !local || !database) {
  console.error('db:reset drops the database; it only runs against a local, non-production one.');
  process.exit(1);
}

const maintenance = new URL(url);
maintenance.pathname = '/postgres';
const admin = new PrismaClient({
  adapter: new PrismaPg({ connectionString: maintenance.toString() }),
});
const quoted = `"${database.replaceAll('"', '""')}"`;
await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${quoted} WITH (FORCE)`);
await admin.$executeRawUnsafe(`CREATE DATABASE ${quoted}`);
await admin.$disconnect();

const run = (args: string[]) => execFileSync('npx', args, { stdio: 'inherit' });
run(['prisma', 'migrate', 'deploy']);
run(['tsx', 'prisma/seed-reference.ts']);
