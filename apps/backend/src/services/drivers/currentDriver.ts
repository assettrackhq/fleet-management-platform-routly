import { Prisma } from '@prisma/client';

/**
 * A vehicle's driver is its open `DriverAssignment`. Select it with this, then
 * flatten with `withCurrentDriver` to get the `driverId` and `driver` the API
 * has always had.
 */
export function currentDriverOf<S extends Prisma.DriverSelect>(select: S) {
  return {
    driverAssignments: {
      where: { endedAt: null },
      take: 1,
      select: { driverId: true, Driver: { select } },
    },
  } as const;
}

/** The whole driver row, for the responses that carry it. */
export const CURRENT_DRIVER = {
  driverAssignments: {
    where: { endedAt: null },
    take: 1,
    select: { driverId: true, Driver: true },
  },
} as const;

type Assigned = { driverAssignments: Array<{ driverId: string; Driver: unknown }> };
type DriverOf<T extends Assigned> = T['driverAssignments'][number]['Driver'];

/** Replaces the open assignment with `driverId` and `driver`, both null when nobody drives. */
export function withCurrentDriver<T extends Assigned>(
  row: T
): Omit<T, 'driverAssignments'> & { driverId: string | null; driver: DriverOf<T> | null } {
  const { driverAssignments, ...rest } = row;
  const open = driverAssignments[0];
  return { ...rest, driverId: open?.driverId ?? null, driver: open?.Driver ?? null };
}

/** Where-clause: the vehicle's current driver is one of these. */
export function withDriverIn(driverIds: string[]) {
  return { driverAssignments: { some: { endedAt: null, driverId: { in: driverIds } } } } as const;
}

/**
 * SQL for the driver a vehicle had at an instant: the assignment whose span
 * holds it. The per-vehicle exclusion constraint guarantees at most one row.
 * `event` is the alias that carries `vehicle_id` and `timestamp`.
 */
export const DRIVER_AT_EVENT = Prisma.sql`(
  SELECT da."driver_id" FROM "driver_assignment" da
  WHERE da."vehicle_id" = e."vehicle_id"
    AND da."began_at" <= e."timestamp"
    AND (da."ended_at" IS NULL OR da."ended_at" > e."timestamp")
  LIMIT 1
)`;
