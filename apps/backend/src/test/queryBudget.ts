import type { PrismaClient } from '@prisma/client';

/**
 * Counts the Prisma operations a piece of code runs, so a test can hold it to a
 * budget ("an ingest batch costs at most 8 queries, whatever the batch size").
 *
 * Test-only: it builds a client extension, which the application never loads.
 * It counts operations, not SQL statements: a nested write is one operation
 * and every call inside a `$transaction([...])` batch counts separately. That
 * errs towards the reading that matters, since a loop of calls is what blows a
 * budget.
 *
 * The count is on the client handed to `fn`, so code under test must use that
 * client: pass it to a service that takes a `PrismaClient`, or spread it into
 * the Fastify instance (`{ ...fastify, prisma: client }`).
 */
export async function countQueries<T>(
  prisma: PrismaClient,
  fn: (client: PrismaClient) => Promise<T>
): Promise<{ result: T; queries: number; operations: string[] }> {
  const operations: string[] = [];
  const client = prisma.$extends({
    query: {
      $allOperations({ model, operation, args, query }) {
        operations.push(model ? `${model}.${operation}` : operation);
        return query(args);
      },
    },
  }) as unknown as PrismaClient;

  const result = await fn(client);
  return { result, queries: operations.length, operations };
}

/** Runs `fn` and fails, naming every operation, if it ran more than `max`. */
export async function expectQueryBudget<T>(
  prisma: PrismaClient,
  fn: (client: PrismaClient) => Promise<T>,
  max: number
): Promise<T> {
  const { result, queries, operations } = await countQueries(prisma, fn);
  if (queries > max) {
    throw new Error(
      `Query budget exceeded: ${queries} operations, at most ${max} allowed.\n  ${operations.join('\n  ')}`
    );
  }
  return result;
}
