import type { Prisma, PrismaClient } from '@prisma/client';
import { type KeysetSort, keysetSortOrderBy, keysetSortPage, keysetSortWhere } from '../keyset.js';
import { flattenTrip, TRIP_WHERE } from './tripShape.js';

type TripOrderBy = Prisma.ActivityOrderByWithRelationInput[];

const PAGE_INCLUDE = {
  tripDetail: true,
  Vehicle: { select: { id: true, name: true, plateNumber: true } },
  Driver: { select: { id: true, name: true } },
  _count: { select: { expenses: true } },
} satisfies Prisma.ActivityInclude;

/** The sort's value on a listed row, for the cursor. */
function valueOf(sort: KeysetSort, row: { id: string }) {
  const value = (row as Record<string, unknown>)[sort.column];
  if (value === null || value === undefined)
    throw new Error(`trip ${row.id} has no ${sort.column}`);
  return value as Date | number;
}

/**
 * One page of the logbook in `sort`'s order, as a keyset read on
 * `(column, id)` (`services/keyset.ts`): page 50 costs what page 1 does and
 * nothing counts the list. `extra` narrows the sort's own column (see
 * `tripSortPresent`).
 */
export async function listTripPage(
  prisma: PrismaClient,
  where: Prisma.ActivityWhereInput,
  sort: KeysetSort,
  page: { limit: number; cursor?: string; extra?: Prisma.ActivityWhereInput }
) {
  const { limit, cursor, extra } = page;
  const rows = await prisma.activity.findMany({
    where: {
      AND: [TRIP_WHERE, where, ...(extra ? [extra] : []), keysetSortWhere(cursor, sort)],
    },
    include: PAGE_INCLUDE,
    orderBy: keysetSortOrderBy(sort) as TripOrderBy,
    take: limit + 1,
  });
  const { data, nextCursor } = keysetSortPage(rows, limit, sort, (row) => valueOf(sort, row));
  return { trips: data.map(flattenTrip), nextCursor };
}

/** The ids of the whole filtered list, in list order. */
export function listTripIds(
  prisma: PrismaClient,
  where: Prisma.ActivityWhereInput,
  orderBy: TripOrderBy
) {
  return prisma.activity.findMany({
    where: { AND: [TRIP_WHERE, where] },
    select: { id: true },
    orderBy,
  });
}

/**
 * Non-deleted record-note counts for one page of trips.
 *
 * Notes key polymorphic targets, so they cannot ride `_count` on the row the
 * way expenses do. One grouped count serves the whole page instead.
 */
export async function countTripNotes(
  prisma: PrismaClient,
  organizationId: string,
  tripIds: string[]
): Promise<Map<string, number>> {
  if (tripIds.length === 0) return new Map();
  const rows = await prisma.recordNote.groupBy({
    by: ['targetId'],
    where: { organizationId, targetType: 'TRIP', targetId: { in: tripIds }, deletedAt: null },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.targetId, row._count._all] as const));
}
