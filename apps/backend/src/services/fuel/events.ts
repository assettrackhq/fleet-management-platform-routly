import { Prisma, type PrismaClient } from '@prisma/client';
import { DRIVER_AT_EVENT } from '../drivers/currentDriver.js';
import { fuelEventOrderBy } from './eventSort.js';
import type { FuelEventQueryFilters, FuelEventRawRow, FuelEventRow } from './types.js';
import { round } from './utils.js';

function buildFuelEventQuery(filters: FuelEventQueryFilters) {
  const eventTypes = filters.type ? [filters.type] : ['FUEL_FILL', 'FUEL_DRAIN'];
  const whereParts: Prisma.Sql[] = [
    Prisma.sql`e.timestamp >= ${filters.from}`,
    Prisma.sql`e.timestamp <= ${filters.to}`,
    Prisma.sql`e.type IN (${Prisma.join(eventTypes)})`,
  ];

  if (filters.vehicleId) {
    whereParts.push(Prisma.sql`e."vehicle_id" = ${filters.vehicleId}::uuid`);
  }
  // RBAC: restrict to an explicit accessible-vehicle set. An empty array means
  // the caller has access to no vehicles → match nothing.
  if (filters.vehicleIds) {
    whereParts.push(
      filters.vehicleIds.length > 0
        ? Prisma.sql`e."vehicle_id" IN (${Prisma.join(filters.vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})`
        : Prisma.sql`FALSE`
    );
  }
  if (filters.organizationId) {
    whereParts.push(Prisma.sql`e."organization_id" = ${filters.organizationId}::uuid`);
  }
  if (filters.groupId) {
    whereParts.push(Prisma.sql`v."group_id" = ${filters.groupId}::uuid`);
  }
  if (filters.driverId) {
    whereParts.push(Prisma.sql`${DRIVER_AT_EVENT} = ${filters.driverId}::uuid`);
  }

  // Litres of a fill or a drain: the event's own `value` column.
  const volumeExpr = Prisma.sql`COALESCE(e."value", 0)`;

  if (filters.minVolume !== undefined) {
    whereParts.push(Prisma.sql`${volumeExpr} >= ${filters.minVolume}`);
  }

  if (filters.suddenOnly) {
    whereParts.push(Prisma.sql`e.type = 'FUEL_DRAIN' AND (e.data->>'drainType') = 'sudden'`);
  }

  return {
    whereClause: Prisma.sql`WHERE ${Prisma.join(whereParts, ' AND ')}`,
    volumeExpr,
  };
}

export async function countFuelEvents(
  prisma: PrismaClient,
  filters: FuelEventQueryFilters
): Promise<number> {
  const { whereClause } = buildFuelEventQuery(filters);
  const result = await prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint as total
    FROM "event" e
    JOIN "vehicle" v ON v.id = e."vehicle_id"
    ${whereClause}
  `);
  return Number(result[0]?.total ?? 0);
}

export async function queryFuelEvents(
  prisma: PrismaClient,
  filters: FuelEventQueryFilters,
  pagination?: { page: number; limit: number }
): Promise<FuelEventRow[]> {
  const { whereClause, volumeExpr } = buildFuelEventQuery(filters);
  const orderClause = fuelEventOrderBy(
    filters.sort ?? 'timestamp',
    filters.dir ?? 'desc',
    volumeExpr
  );
  const paginationClause = pagination
    ? Prisma.sql`LIMIT ${pagination.limit} OFFSET ${(pagination.page - 1) * pagination.limit}`
    : Prisma.sql``;

  const rows = await prisma.$queryRaw<Array<FuelEventRawRow>>(Prisma.sql`
    SELECT
      e.id,
      e.type,
      e.timestamp,
      e."vehicle_id" as "vehicleId",
      v.name as "vehicleName",
      (SELECT d.name FROM "driver" d WHERE d.id = ${DRIVER_AT_EVENT}) as "driverName",
      e.lat,
      e.lon,
      e.data,
      ${volumeExpr} as volume,
      e.data->>'drainType' as "drainType"
    FROM "event" e
    JOIN "vehicle" v ON v.id = e."vehicle_id"
    ${whereClause}
    ORDER BY ${orderClause}
    ${paginationClause}
  `);

  return rows.map((event) => {
    const rawData = event.data;
    const data = rawData && typeof rawData === 'object' ? (rawData as Record<string, unknown>) : {};
    const drainType =
      typeof event.drainType === 'string'
        ? event.drainType
        : typeof data.drainType === 'string'
          ? data.drainType
          : '';
    const volumeValue = Number(event.volume ?? 0);

    return {
      id: event.id,
      type: event.type,
      timestamp: event.timestamp instanceof Date ? event.timestamp : new Date(event.timestamp),
      vehicleId: event.vehicleId,
      vehicleName: event.vehicleName,
      driverName: event.driverName ?? null,
      lat: event.lat,
      lon: event.lon,
      volume: Number.isFinite(volumeValue) ? round(volumeValue, 1) : null,
      data: { ...data, drainType },
    };
  });
}
