import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

/**
 * The Prisma client the seeds and the operational scripts use.
 *
 * They must not import the factory from `src/lib/prismaClient.ts`, which works
 * everywhere except where these scripts matter most: the production image ships
 * `dist/`, `prisma/`, `scripts/` and `node_modules/`, and no `src/`. Every one
 * of them — creating the first administrator, resetting a password, installing
 * the event vocabulary — would die on
 * `Cannot find module '/app/src/lib/prismaClient.js'`.
 *
 * That is the rule the two script directories divide on, and it is worth
 * stating: anything reaching into `src/` is a development tool and cannot run in
 * production. The scripts the docs run inside the container must not, and
 * `scripts/check-image-scripts.mjs` (part of `pnpm boundaries`) holds them to it.
 *
 * Same wiring as the service's own factory: Prisma 7 does not read
 * `DATABASE_URL` from the schema and does not ship a pool, so the client is
 * handed a driver adapter that owns the connection.
 */
export function createScriptPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set — there is no database to talk to.');
  }

  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
