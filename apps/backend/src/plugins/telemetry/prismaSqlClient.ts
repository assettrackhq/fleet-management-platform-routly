import type { PrismaClient } from '@prisma/client';
import type { SqlClient } from 'fleet-telematics-engine';

/** The store speaks SQL through a port; Prisma's raw interface is the adapter. */
export function prismaSqlClient(prisma: Pick<PrismaClient, '$queryRawUnsafe'>): SqlClient {
  return {
    query: <T>(text: string, params: unknown[]) => prisma.$queryRawUnsafe<T[]>(text, ...params),
  };
}
