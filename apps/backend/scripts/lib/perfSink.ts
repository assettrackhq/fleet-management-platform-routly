import type { PrismaClient } from '@prisma/client';

/**
 * Buffers rows per table and writes each full buffer as one multi-row insert.
 * Postgres allows 65 535 bind parameters a statement; the widest table here
 * has about twenty columns, hence the cap on rows.
 */
const CHUNK = 2500;

type Delegate = { createMany: (args: { data: never[] }) => Promise<unknown> };

export function createSink(prisma: PrismaClient) {
  const buffers = new Map<string, unknown[]>();
  const written = new Map<string, number>();

  const write = async (table: string) => {
    const rows = buffers.get(table);
    if (!rows?.length) return;
    buffers.set(table, []);
    await (prisma as unknown as Record<string, Delegate>)[table].createMany({
      data: rows as never[],
    });
    written.set(table, (written.get(table) ?? 0) + rows.length);
  };

  /**
   * Tables first used earlier go first: a child row (`tripDetail`) must not be
   * written before the parent (`activity`) rows still waiting in their buffer.
   */
  const flush = async (table: string) => {
    for (const earlier of [...buffers.keys()]) {
      await write(earlier);
      if (earlier === table) return;
    }
  };

  return {
    prisma,
    /** For rows written outside the sink, so the summary still counts them. */
    count(table: string, rows: number) {
      written.set(table, (written.get(table) ?? 0) + rows);
    },
    async add(table: string, row: unknown) {
      const rows = buffers.get(table) ?? [];
      rows.push(row);
      buffers.set(table, rows);
      if (rows.length >= CHUNK) await flush(table);
    },
    /** Writes what is left, in the order the tables were first used. */
    async finish() {
      for (const table of [...buffers.keys()]) await write(table);
      return Object.fromEntries(written);
    },
    flush,
  };
}

export type Sink = ReturnType<typeof createSink>;
