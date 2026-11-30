import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '@prisma/client';
import { config } from '../config/env.js';

/**
 * Builds a Prisma client.
 *
 * Prisma 7 does not read `DATABASE_URL` from the schema and does not ship
 * its own connection pool: the client is handed a driver adapter, and the
 * adapter owns the connection. Calling `new PrismaClient()` directly in each
 * place would mean a copy of that wiring in each; everything comes
 * through here instead, so how this service talks to Postgres is decided once.
 */
export function createPrismaClient(options: Prisma.PrismaClientOptions = {}): PrismaClient {
  const connectionString = config.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set — Prisma has no database to connect to.');
  }

  return new PrismaClient({
    // Every session in UTC. The adapter sends a Date as UTC wall-clock text
    // with no offset, and Postgres reads such text in the session's TimeZone:
    // on a server set to Europe/Warsaw every timestamp was stored an hour or
    // two early. Prisma's own reads undid the shift, so only raw SQL saw it —
    // `AT TIME ZONE 'UTC'`, `now()`, `date_bin` — and the telemetry store is
    // raw SQL. A server already in UTC (the Docker image) is unaffected.
    adapter: new PrismaPg({ connectionString, options: '-c TimeZone=UTC' }),
    ...options,
  });
}
