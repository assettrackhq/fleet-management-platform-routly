import { Prisma, type PrismaClient } from '@prisma/client';
import {
  currentDriverOf,
  DRIVER_AT_EVENT,
  withCurrentDriver,
  withDriverIn,
} from '../drivers/currentDriver.js';
import { mapSlugToEventTypes } from './eventTypes.js';
import { attachDrivingScores } from './objectsDrivingScore.js';
import { calculateTotals, createEmptyRow, enrichRowFromGroupKey } from './objectsHelpers.js';
import type { ObjectsReport, ObjectsReportRow, ReportConfig } from './types.js';

// SQL aggregation result type
interface SqlAggregationRow {
  group_key: string | null;
  event_count: bigint;
  trip_count: bigint;
  total_distance: number | null;
  max_speed: number | null;
  speeding_count: bigint;
  harsh_acceleration_count: bigint;
  harsh_braking_count: bigint;
  harsh_cornering_count: bigint;
  idle_count: bigint;
  total_idle_duration: number | null;
  fuel_fill_count: bigint;
  fuel_drain_count: bigint;
  avg_eco_score: number | null;
}

/**
 * Generate objects report using SQL aggregation for scale
 * Aggregates events by vehicle/driver/date directly in PostgreSQL
 */
export async function generateObjectsReport(
  prisma: PrismaClient,
  config: ReportConfig
): Promise<ObjectsReport> {
  const { rowGroupBy, eventTypes, from, to, vehicleIds, groupIds, driverIds } = config;

  // SECURITY: a grant-restricted caller with ZERO accessible vehicles must get
  // an empty report — never an unfiltered (whole-org) aggregation. An
  // organisation-less call gets the same empty answer in every generator.
  if (config.restrictedToEmptyScope || !config.organizationId) {
    return {
      type: 'OBJECTS',
      config,
      rows: [],
      totals: createEmptyRow('TOTAL', 'Total'),
      generatedAt: new Date(),
    };
  }

  // Fetch vehicles with their relations (needed for labels)
  const vehicleWhere: Prisma.VehicleWhereInput = { archivedAt: null };
  // Filter by organization for multi-tenancy
  if (config.organizationId) vehicleWhere.organizationId = config.organizationId;
  if (vehicleIds && vehicleIds.length > 0) vehicleWhere.id = { in: vehicleIds };
  if (groupIds && groupIds.length > 0) vehicleWhere.groupId = { in: groupIds };
  if (driverIds && driverIds.length > 0) Object.assign(vehicleWhere, withDriverIn(driverIds));

  const vehicles = await prisma.vehicle
    .findMany({
      where: vehicleWhere,
      include: {
        ...currentDriverOf({ id: true, name: true }),
        group: { select: { id: true, name: true } },
      },
    })
    .then((rows) => rows.map(withCurrentDriver));

  if (vehicles.length === 0) {
    return {
      type: 'OBJECTS',
      config,
      rows: [],
      totals: createEmptyRow('TOTAL', 'Total'),
      generatedAt: new Date(),
    };
  }

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const groupLabelMap = new Map<string, string>();
  const driverLabelMap = new Map<string, string>();

  for (const vehicle of vehicles) {
    if (vehicle.groupId && vehicle.group?.name) {
      groupLabelMap.set(vehicle.groupId, vehicle.group.name);
    }
    if (vehicle.driverId && vehicle.driver?.name) {
      driverLabelMap.set(vehicle.driverId, vehicle.driver.name);
    }
  }
  const vehicleIdsFilter = vehicles.map((v) => v.id);
  const groupByExpr = getGroupByExpression(rowGroupBy);
  // Same slug vocabulary as the events report: the UI offers lowercase API
  // slugs, the database holds codes, and matching verbatim here meant a
  // lowercase selection silently matched zero rows.
  const normalizedTypes = eventTypes.flatMap(mapSlugToEventTypes);
  const eventTypeFilter =
    normalizedTypes.length > 0
      ? Prisma.sql`AND e.type IN (${Prisma.join(normalizedTypes)})`
      : Prisma.empty;

  // Execute SQL aggregation query
  const aggregationResult = await prisma.$queryRaw<SqlAggregationRow[]>`
    SELECT
      ${groupByExpr} as group_key,
      COUNT(*) as event_count,
      COUNT(*) FILTER (WHERE e.type = 'TRIP_END') as trip_count,
      COALESCE(SUM((e.data->>'distance')::numeric) FILTER (WHERE e.type = 'TRIP_END'), 0) as total_distance,
      COALESCE(MAX((e.data->>'maxSpeed')::numeric), 0) as max_speed,
      COUNT(*) FILTER (WHERE e.type = 'SPEEDING_END') as speeding_count,
      COUNT(*) FILTER (WHERE e.type = 'HARSH_ACCELERATION') as harsh_acceleration_count,
      COUNT(*) FILTER (WHERE e.type = 'HARSH_BRAKING') as harsh_braking_count,
      COUNT(*) FILTER (WHERE e.type = 'HARSH_CORNERING') as harsh_cornering_count,
      COUNT(*) FILTER (WHERE e.type = 'IDLE_END') as idle_count,
      COALESCE(SUM((e.data->>'duration')::numeric / 60) FILTER (WHERE e.type = 'IDLE_END'), 0) as total_idle_duration,
      COUNT(*) FILTER (WHERE e.type = 'FUEL_FILL') as fuel_fill_count,
      COUNT(*) FILTER (WHERE e.type = 'FUEL_DRAIN') as fuel_drain_count,
      AVG(e."eco_score") FILTER (WHERE e.type = 'TRIP_END' AND e."eco_score" IS NOT NULL) as avg_eco_score
    FROM (
      SELECT "vehicle_id", timestamp, type, data, "eco_score" FROM "event"
      UNION ALL
      -- A trip is an activity; it reports as the TRIP_END it stands for.
      SELECT "vehicle_id", "ended_at", 'TRIP_END',
        jsonb_build_object('distance', "distance_m" / 1000.0, 'maxSpeed', "max_speed_kmh"),
        ("metrics"->>'ecoScore')::numeric
      FROM "activity" WHERE "kind" = 'trip' AND "ended_at" IS NOT NULL
    ) e
    WHERE e."vehicle_id" IN (${Prisma.join(vehicleIdsFilter.map((id) => Prisma.sql`${id}::uuid`))})
      AND e.timestamp >= ${from}
      AND e.timestamp <= ${to}
      ${eventTypeFilter}
    GROUP BY ${groupByExpr}
    ORDER BY ${groupByExpr}
  `;

  // Transform SQL results to report rows
  const rows: ObjectsReportRow[] = aggregationResult.map((sqlRow) => {
    const groupKey = sqlRow.group_key ?? '';
    const row = createEmptyRow(groupKey, '');
    row.eventCount = Number(sqlRow.event_count);
    row.tripCount = Number(sqlRow.trip_count);
    row.totalDistance = Math.round((sqlRow.total_distance || 0) * 100) / 100;
    row.maxSpeed = Math.round(sqlRow.max_speed || 0);
    row.speedingCount = Number(sqlRow.speeding_count);
    row.harshAccelerationCount = Number(sqlRow.harsh_acceleration_count);
    row.harshBrakingCount = Number(sqlRow.harsh_braking_count);
    row.harshCorneringCount = Number(sqlRow.harsh_cornering_count);
    row.idleCount = Number(sqlRow.idle_count);
    row.totalIdleDuration = Math.round(sqlRow.total_idle_duration || 0);
    row.fuelFillCount = Number(sqlRow.fuel_fill_count);
    row.fuelDrainCount = Number(sqlRow.fuel_drain_count);
    row.ecoScore =
      sqlRow.avg_eco_score !== null && sqlRow.avg_eco_score !== undefined
        ? Math.round(Number(sqlRow.avg_eco_score) * 100) / 100
        : null;
    enrichRowFromGroupKey(row, rowGroupBy, groupKey, vehicleMap, groupLabelMap, driverLabelMap);
    return row;
  });

  const totals = calculateTotals(rows);
  await attachDrivingScores(prisma, config, rows, totals);

  return {
    type: 'OBJECTS',
    config,
    rows,
    totals,
    generatedAt: new Date(),
  };
}

/**
 * Get SQL GROUP BY expression based on rowGroupBy setting
 */
function getGroupByExpression(rowGroupBy: string): Prisma.Sql {
  switch (rowGroupBy) {
    case 'VEHICLE':
      return Prisma.sql`e."vehicle_id"`;
    case 'VEHICLE_GROUP':
      return Prisma.sql`(SELECT v."group_id" FROM "vehicle" v WHERE v.id = e."vehicle_id")`;
    case 'DRIVER':
      return Prisma.sql`${DRIVER_AT_EVENT}`;
    case 'DATE':
      return Prisma.sql`DATE(e.timestamp AT TIME ZONE 'UTC')::text`;
    default:
      return Prisma.sql`e."vehicle_id"`;
  }
}
