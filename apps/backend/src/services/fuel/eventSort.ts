import { Prisma } from '@prisma/client';

/**
 * Every column the fuel events table orders by. `level` and `location` are
 * derived from a payload not every event carries (and a coordinate pair is
 * not one value), so they stay unsortable rather than reshuffling a page.
 */
export const FUEL_EVENT_SORTS = ['timestamp', 'vehicle', 'driver', 'type', 'volume'] as const;

export type FuelEventSort = (typeof FUEL_EVENT_SORTS)[number];
export type FuelEventDir = 'asc' | 'desc';

const ASC = Prisma.sql`ASC`;
const DESC = Prisma.sql`DESC`;
const dirSql = (dir: FuelEventDir) => (dir === 'asc' ? ASC : DESC);

/** The requested key, before the tiebreak that makes the order total. */
const LEAD: Record<FuelEventSort, (dir: FuelEventDir, volumeExpr: Prisma.Sql) => Prisma.Sql> = {
  timestamp: (dir) => Prisma.sql`e.timestamp ${dirSql(dir)}`,
  vehicle: (dir) => Prisma.sql`v.name ${dirSql(dir)}`,
  // Postgres' own null order: last going up, first going down.
  driver: (dir) => Prisma.sql`"driverName" ${dirSql(dir)}`,
  type: (dir) => Prisma.sql`e.type ${dirSql(dir)}`,
  volume: (dir, volumeExpr) => Prisma.sql`${volumeExpr} ${dirSql(dir)}`,
};

/**
 * Row order for `GET /v1/fuel/events` and its export.
 *
 * Only a whitelisted key reaches the SQL — the caller's string never does.
 * Rows the chosen column calls equal read newest first, then by id. The id is
 * what makes the order total, and the list is paged: a tie the comparator
 * cannot break is free to come back in a different arrangement on the next
 * page, so the reader sees one event twice and another not at all.
 */
export function fuelEventOrderBy(
  sort: FuelEventSort,
  dir: FuelEventDir,
  volumeExpr: Prisma.Sql
): Prisma.Sql {
  const lead = (LEAD[sort] ?? LEAD.timestamp)(dir, volumeExpr);
  const secondary = sort === 'timestamp' ? [] : [Prisma.sql`e.timestamp DESC`];
  return Prisma.join([lead, ...secondary, Prisma.sql`e.id ASC`], ', ');
}
