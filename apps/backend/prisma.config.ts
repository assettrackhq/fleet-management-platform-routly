import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * In Prisma 7 the connection URL lives outside the schema.
 *
 * `datasource.url` is not read from `schema.prisma`; the CLI takes it
 * from here (for migrate, db push and studio) and the client takes it from the
 * driver adapter it is constructed with. See `src/lib/prismaClient.ts` for the
 * runtime half.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
