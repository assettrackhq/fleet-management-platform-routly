import type { FastifyInstance } from 'fastify';
import { config } from '../config/env.js';
import { dropExpiredPartitions, PARTITIONED } from './partitions.js';
import { RETENTION_RULES, type RetentionRule } from './retentionRules.js';

export { RETENTION_RULES } from './retentionRules.js';

const DAY_MS = 86_400_000;

export interface TableUsage {
  table: string;
  rows: number;
  oldest: string | null;
  days: number | null;
  reason: string;
  /** Rows a prune would remove right now. */
  expired: number;
}

/** What `getUsage` and `prune` need of a delegate, which is the same three calls. */
interface RetentionDelegate {
  count: (args?: unknown) => Promise<number>;
  findFirst: (args?: unknown) => Promise<Record<string, Date> | null>;
  deleteMany: (args?: unknown) => Promise<{ count: number }>;
}

/**
 * Prisma's delegates are overloaded past what this needs, so the rule declares
 * `unknown` and the cast happens here, once.
 */
function delegateFor(fastify: FastifyInstance, rule: RetentionRule): RetentionDelegate {
  return rule.delegate(fastify.prisma) as RetentionDelegate;
}

/**
 * Rows dated by when the thing happened rather than by when we wrote it.
 * Everything absent from this map uses `createdAt`.
 *
 * `Telemetry` is the one that matters: its primary key leads on `ident`, so a
 * delete by time is served by the BRIN index on `timestamp` — see the schema.
 */
const DATE_FIELD: Record<string, string> = {
  Event: 'timestamp',
  Activity: 'begin',
  Alert: 'timestamp',
  Telemetry: 'timestamp',
  CalculatorState: 'updatedAt',
  TelemetryHourly: 'hour',
};

export async function getUsage(fastify: FastifyInstance): Promise<TableUsage[]> {
  const now = Date.now();

  return Promise.all(
    RETENTION_RULES.map(async (rule) => {
      const delegate = delegateFor(fastify, rule);
      const field = DATE_FIELD[rule.table] ?? 'createdAt';
      const cutoff = rule.days === null ? null : new Date(now - rule.days * DAY_MS);

      const [rows, oldest, expired] = await Promise.all([
        delegate.count(),
        delegate.findFirst({
          orderBy: { [field]: 'asc' },
          select: { [field]: true },
        }) as Promise<Record<string, Date> | null>,
        cutoff ? delegate.count({ where: { [field]: { lt: cutoff } } }) : Promise.resolve(0),
      ]);

      return {
        table: rule.table,
        rows,
        oldest: oldest ? (oldest[field] as Date).toISOString() : null,
        days: rule.days,
        reason: rule.reason,
        expired,
      };
    })
  );
}

export interface PruneResult {
  table: string;
  deleted: number;
}

/**
 * Delete what has aged out. Only the rules with a window are touched, and only
 * ever by date — there is no "delete everything" path here on purpose.
 *
 * A partitioned table first loses every partition that ended before the
 * cutoff, which is a `DROP TABLE` and leaves nothing to vacuum. Rows older than
 * the cutoff that remain (the partition the cutoff falls in, and the default
 * partition) are deleted as before, so the window stays exact.
 */
export async function prune(fastify: FastifyInstance): Promise<PruneResult[]> {
  const now = Date.now();
  const results: PruneResult[] = [];

  for (const rule of RETENTION_RULES) {
    if (rule.days === null) continue;
    const delegate = delegateFor(fastify, rule);
    const field = DATE_FIELD[rule.table] ?? 'createdAt';
    const cutoff = new Date(now - rule.days * DAY_MS);

    const partitioned = PARTITIONED.find((entry) => entry.rule === rule.table);
    const dropped = partitioned
      ? await dropExpiredPartitions(fastify.prisma, partitioned.table, cutoff)
      : 0;
    const { count } = await delegate.deleteMany({ where: { [field]: { lt: cutoff } } });
    results.push({ table: rule.table, deleted: dropped + count });
  }

  return results;
}

export function isPruningEnabled(): boolean {
  return config.RETENTION_ENABLED;
}
