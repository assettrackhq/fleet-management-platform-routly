import { Prisma, type PrismaClient } from '@prisma/client';
import type { TelemetryRow } from 'fleet-telematics-store';
import { coerceRow, normalizeIdentList, ROW_COLUMNS } from './shared.js';

/** Latest point for one device. */
export async function getLatestPositionByIdent(
  prisma: PrismaClient,
  ident: string
): Promise<TelemetryRow | null> {
  const rows = await prisma.$queryRaw<TelemetryRow[]>`
    SELECT ${ROW_COLUMNS}
    FROM telemetry
    WHERE ident = ${ident}
    ORDER BY timestamp DESC
    LIMIT 1
  `;
  return rows[0] ? coerceRow(rows[0]) : null;
}

/**
 * Latest point per device, one query for the whole set.
 *
 * ClickHouse expresses this as `LIMIT 1 BY ident`; the Postgres equivalent is
 * `DISTINCT ON (ident)` with a matching leading ORDER BY, which the
 * (ident, timestamp DESC) index serves directly.
 */
export async function getLatestPositionsByIdentBulk(
  prisma: PrismaClient,
  idents: string[]
): Promise<Map<string, TelemetryRow>> {
  const result = new Map<string, TelemetryRow>();
  const clean = normalizeIdentList(idents);
  if (clean.length === 0) return result;

  const rows = await prisma.$queryRaw<TelemetryRow[]>`
    SELECT DISTINCT ON (ident) ${ROW_COLUMNS}
    FROM telemetry
    WHERE ident IN (${Prisma.join(clean)})
    ORDER BY ident, timestamp DESC
  `;

  for (const row of rows) result.set(row.ident, coerceRow(row));
  return result;
}

/** All points for one device in a time range, oldest first. */
export async function getRange(
  prisma: PrismaClient,
  ident: string,
  from: Date,
  to: Date,
  limit: number = 10000
): Promise<TelemetryRow[]> {
  const rows = await prisma.$queryRaw<TelemetryRow[]>`
    SELECT ${ROW_COLUMNS}
    FROM telemetry
    WHERE ident = ${ident}
      AND timestamp >= ${from}
      AND timestamp <= ${to}
    ORDER BY timestamp ASC
    LIMIT ${limit}
  `;
  return rows.map(coerceRow);
}
