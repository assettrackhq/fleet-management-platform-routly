import type { FastifyInstance } from 'fastify';
import type { SortCandidate } from '../../../services/vehicles/list/fetch.js';

/**
 * Paging the fleet list, against a Postgres that is legal but unhelpful.
 *
 * Two pages of one list are two requests, so two queries. SQL promises
 * nothing about the order of rows an `ORDER BY` does not separate, and the
 * next query is free to choose a different one — only a total order survives
 * that. The stub below does exactly what SQL allows: it hands ties back the
 * other way round on every second query.
 */

export const START = new Date('2026-10-07T00:00:00.000Z');
export const END = new Date('2026-10-07T23:59:59.999Z');
export const BATCH = 500;

export const rows = (count: number, name?: (index: number) => string): SortCandidate[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `id-${String(index).padStart(4, '0')}`,
    ident: `ident-${index}`,
    deviceAssignments: [
      { device: { ident: `ident-${index}`, provider: null, providerDeviceId: null } },
    ],
    name: name ? name(index) : `Unit ${String(index).padStart(4, '0')}`,
    assetClass: 'POWERED' as const,
  }));

type OrderKey = Partial<Record<keyof SortCandidate, 'asc' | 'desc'>>;

interface FindManyArgs {
  where?: { id?: { in?: string[] } };
  orderBy?: OrderKey | OrderKey[];
  skip?: number;
  take?: number;
}

export function stubFleet(
  fleet: SortCandidate[],
  driverOf: (row: SortCandidate) => string | null = () => null
) {
  const positionBatches: number[] = [];
  const statsIdents: string[] = [];
  const driverIdBatches: number[] = [];
  let openQueries = 0;

  const compare = (orderBy: OrderKey | OrderKey[] | undefined) => {
    const keys = orderBy === undefined ? [] : Array.isArray(orderBy) ? orderBy : [orderBy];
    return (a: SortCandidate, b: SortCandidate) => {
      for (const key of keys) {
        const [field, dir] = Object.entries(key)[0] as [keyof SortCandidate, 'asc' | 'desc'];
        const cmp = String(a[field]).localeCompare(String(b[field]));
        if (cmp !== 0) return cmp * (dir === 'asc' ? 1 : -1);
      }
      return 0;
    };
  };

  const fastify = {
    prisma: {
      // Every unit has had its tracker since the beginning of time.
      deviceAssignment: {
        findMany: async (args: { where: { vehicleId: { in: string[] } } }) =>
          fleet
            .filter((row) => row.ident && args.where.vehicleId.in.includes(row.id))
            .map((row) => ({
              vehicleId: row.id,
              beganAt: new Date(0),
              endedAt: null,
              device: { ident: row.ident },
            })),
      },
      // The open assignments `getCurrentDrivers` reads, which a driver order
      // resolves over the whole candidate set.
      driverAssignment: {
        findMany: async (args: { where: { vehicleId: { in: string[] } } }) => {
          driverIdBatches.push(args.where.vehicleId.in.length);
          return [];
        },
      },
      vehicle: {
        findMany: async (args: FindManyArgs) => {
          const pinned = args.where?.id?.in;
          if (pinned) {
            const rows = fleet.filter((row) => pinned.includes(row.id));
            return rows.map((row) => {
              const driver = driverOf(row);
              return {
                ...row,
                driverAssignments: driver
                  ? [{ driverId: driver, Driver: { id: driver, name: driver } }]
                  : [],
              };
            });
          }

          openQueries += 1;
          const engineOrder = openQueries % 2 === 0 ? [...fleet].reverse() : [...fleet];
          const sorted = engineOrder.sort(compare(args.orderBy));
          const skip = args.skip ?? 0;
          const page = args.take === undefined ? sorted : sorted.slice(skip, skip + args.take);
          return page.map((row) => ({ ...row, driverAssignments: [] }));
        },
        count: async () => fleet.length,
      },
      $queryRaw: async () => [],
    },
    telemetry: {
      getLatestPositionsByIdentBulk: async (idents: string[]) => {
        positionBatches.push(idents.length);
        return new Map();
      },
      getStatsByIdentBulk: async (idents: string[]) => {
        statsIdents.push(...idents);
        return new Map();
      },
    },
  } as unknown as FastifyInstance;

  return { fastify, positionBatches, statsIdents, driverIdBatches };
}

export const sortedOptions = (page: number, limit: number) => ({
  sort: 'name' as const,
  dir: 'asc' as const,
  offlineThresholdMs: 10 * 60_000,
  page,
  limit,
  start: START,
  endInclusive: END,
  endExclusive: END,
});
