import { Prisma, type PrismaClient } from '@prisma/client';

/**
 * The append-only tables PostgreSQL splits by time, and how.
 *
 * The baseline creates each as a partitioned table with a default partition
 * (`prisma/sql/040_partitions.sql`); the children for real periods are created
 * here, ahead of the data. Keep in step with `PARTITIONED_TABLES` in
 * `scripts/lib/baseline.ts`, which a test enforces.
 */
export interface PartitionedTable {
  table: string;
  column: string;
  period: 'month' | 'day';
  /** The retention rule (and Prisma model) over this table. */
  rule: string;
}

export const PARTITIONED: PartitionedTable[] = [
  { table: 'event', column: 'timestamp', period: 'month', rule: 'Event' },
  { table: 'audit_log', column: 'created_at', period: 'month', rule: 'AuditLog' },
  { table: 'notification', column: 'created_at', period: 'month', rule: 'Notification' },
  { table: 'telemetry', column: 'timestamp', period: 'day', rule: 'Telemetry' },
];

/** Periods created beyond the current one on each run. */
const AHEAD = 2;

export interface Partition {
  name: string;
  from: Date;
  to: Date;
}

/** Start of the UTC month or day that holds `date`. */
export function periodStart(date: Date, period: PartitionedTable['period']): Date {
  return period === 'month'
    ? new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
    : new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function nextPeriod(start: Date, period: PartitionedTable['period']): Date {
  return period === 'month'
    ? new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1))
    : new Date(start.getTime() + 86_400_000);
}

const digits = (value: Date, period: PartitionedTable['period']) =>
  value
    .toISOString()
    .slice(0, period === 'month' ? 7 : 10)
    .replace(/-/g, '');

export function partitionName(table: string, start: Date, period: PartitionedTable['period']) {
  return `${table}_${digits(start, period)}`;
}

/** The range a child's name stands for; null for the default partition or a name that is not ours. */
export function parsePartition(table: string, name: string): Partition | null {
  const match = new RegExp(`^${table}_(\\d{4})(\\d{2})(\\d{2})?$`).exec(name);
  if (!match) return null;
  const [, year, month, day] = match;
  const period = day ? 'day' : 'month';
  const from = new Date(Date.UTC(Number(year), Number(month) - 1, day ? Number(day) : 1));
  return { name, from, to: nextPeriod(from, period) };
}

/**
 * Creates the previous, current and next `AHEAD` periods of every partitioned
 * table. The previous one catches a tracker that reports late across a
 * boundary. Returns the names it created.
 */
export async function ensurePartitions(prisma: PrismaClient, now = new Date()): Promise<string[]> {
  const created: string[] = [];
  for (const table of PARTITIONED) {
    const current = periodStart(now, table.period);
    let start =
      table.period === 'month'
        ? new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 1, 1))
        : new Date(current.getTime() - 86_400_000);
    for (let i = 0; i < AHEAD + 2; i++) {
      const { made, end } = await ensureChild(prisma, table, start);
      if (made) created.push(partitionName(table.table, start, table.period));
      start = end;
    }
  }
  return created;
}

/**
 * Creates every period from `from` through `to` of every partitioned table,
 * for a seed that writes history: rows older than the window would otherwise
 * all land in the default partition.
 */
export async function ensurePartitionsBetween(
  prisma: PrismaClient,
  from: Date,
  to: Date
): Promise<void> {
  for (const table of PARTITIONED) {
    for (let start = periodStart(from, table.period); start <= to; ) {
      start = (await ensureChild(prisma, table, start)).end;
    }
  }
}

async function ensureChild(prisma: PrismaClient, table: PartitionedTable, start: Date) {
  const end = nextPeriod(start, table.period);
  const name = partitionName(table.table, start, table.period);
  const [row] = await prisma.$queryRaw<Array<{ made: boolean }>>(
    Prisma.sql`SELECT part.ensure_partition(${table.table}, ${name}, ${table.column}, ${start}::timestamptz, ${end}::timestamptz) AS made`
  );
  return { made: Boolean(row?.made), end };
}

/** The dated partitions of a table, oldest first. The default partition is not listed. */
export async function listPartitions(prisma: PrismaClient, table: string): Promise<Partition[]> {
  const rows = await prisma.$queryRaw<Array<{ name: string }>>(Prisma.sql`
    SELECT c.relname AS name
    FROM pg_inherits i
    JOIN pg_class c ON c.oid = i.inhrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'part'
    WHERE i.inhparent = ${`public.${table}`}::regclass
  `);
  return rows
    .map((row) => parsePartition(table, row.name))
    .filter((partition): partition is Partition => partition !== null)
    .sort((a, b) => a.from.getTime() - b.from.getTime());
}

/**
 * Drops every partition that ends at or before `cutoff`; returns how many rows
 * went with them. `notBefore` leaves earlier partitions alone, which is how a
 * test works on a range of its own in a database other tests are using.
 */
export async function dropExpiredPartitions(
  prisma: PrismaClient,
  table: string,
  cutoff: Date,
  notBefore?: Date
): Promise<number> {
  const expired = (await listPartitions(prisma, table)).filter(
    (p) => p.to <= cutoff && (!notBefore || p.from >= notBefore)
  );
  let rows = 0;
  for (const { name } of expired) {
    // The name came from `parsePartition`, so it is `<table>_<digits>`.
    const partition = Prisma.raw(`part."${name}"`);
    const [count] = await prisma.$queryRaw<Array<{ n: bigint }>>(
      Prisma.sql`SELECT count(*)::bigint AS n FROM ${partition}`
    );
    await prisma.$executeRaw(Prisma.sql`DROP TABLE ${partition}`);
    rows += Number(count?.n ?? 0);
  }
  return rows;
}
