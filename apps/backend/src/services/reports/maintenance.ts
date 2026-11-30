import type { Prisma, PrismaClient } from '@prisma/client';
import { withDriverIn } from '../drivers/currentDriver.js';
import { dayKeyInTimezone } from '../driving/score.js';
import { standingOf } from '../maintenance/due.js';
import { readingsFor } from '../maintenance/readings.js';
import { TRIP_WHERE } from '../trips/tripShape.js';
import { currencyTotals, RowBook } from './maintenanceRows.js';
import type { MaintenanceReport } from './maintenanceTypes.js';
import type { ReportConfig } from './types.js';

/**
 * The scheduled maintenance report: plan schedule plus spend, per
 * vehicle, performer or day. The screen's journal and the analytics endpoint
 * answer the interactive questions; this answers the emailed one — what got
 * done, what it cost, and what is coming due.
 *
 * Spend stays per currency, as on the costs screen: a fleet paying in euros
 * and kronor gets a row and a total for each, never one number that adds
 * them.
 */

function emptyReport(config: ReportConfig): MaintenanceReport {
  return {
    type: 'MAINTENANCE',
    config,
    rows: [],
    totals: currencyTotals([]),
    generatedAt: new Date(),
  };
}

export async function generateMaintenanceReport(
  prisma: PrismaClient,
  config: ReportConfig
): Promise<MaintenanceReport> {
  // No organisation is no scope: an unscoped query here would read every
  // tenant's vehicles.
  if (config.restrictedToEmptyScope || !config.organizationId) return emptyReport(config);

  const vehicleWhere: Prisma.VehicleWhereInput = { organizationId: config.organizationId };
  if (config.vehicleIds && config.vehicleIds.length > 0) {
    vehicleWhere.id = { in: config.vehicleIds };
  }
  if (config.groupIds && config.groupIds.length > 0) vehicleWhere.groupId = { in: config.groupIds };
  // The driver filter is a Driver id, so it narrows the vehicles those
  // drivers are assigned to — as the objects and events reports read it —
  // not the records a user logged.
  if (config.driverIds && config.driverIds.length > 0) {
    Object.assign(vehicleWhere, withDriverIn(config.driverIds));
  }

  const vehicles = await prisma.vehicle.findMany({
    where: vehicleWhere,
    select: { id: true, name: true, plateNumber: true, archivedAt: true },
  });
  if (vehicles.length === 0) return emptyReport(config);
  const records = await prisma.maintenanceRecord.findMany({
    where: {
      vehicleId: { in: vehicles.map((v) => v.id) },
      performedAt: { gte: config.from, lte: config.to },
      // Who logged the work — a User, so apart from the Driver filter above.
      ...(config.performerIds && config.performerIds.length > 0
        ? { createdById: { in: config.performerIds } }
        : {}),
    },
    select: {
      vehicleId: true,
      performedAt: true,
      createdById: true,
      cost: true,
      currency: true,
      items: { select: { kind: true, quantity: true, unitPrice: true } },
    },
    // Which currency a group's first row takes must not depend on the
    // order Postgres happens to return rows in.
    orderBy: [{ performedAt: 'asc' }, { id: 'asc' }],
  });

  // A retired vehicle with nothing in the period is not part of the report,
  // on any axis: its kilometres would count by day and not by vehicle, so
  // the two totals of one period would disagree.
  const withRecords = new Set(records.map((record) => record.vehicleId));
  const reported = vehicles.filter(
    (vehicle) => vehicle.archivedAt === null || withRecords.has(vehicle.id)
  );
  const reportedIds = reported.map((vehicle) => vehicle.id);
  const inPeriod = {
    ...TRIP_WHERE,
    vehicleId: { in: reportedIds },
    begin: { gte: config.from, lte: config.to },
  };

  const book = new RowBook();
  if (config.rowGroupBy === 'DATE') {
    // Days in the requester's zone, as the Driving Score report counts them:
    // a service at 23:30 in Stockholm belongs to that evening, not to UTC's
    // next morning.
    const timeZone = config.timeZone ?? 'UTC';
    // A day's distance comes from its trips, bucketed here: a day is a
    // presentation bucket, not a column to group by, and a report's trips
    // are hundreds of rows, not millions.
    const dayTrips = await prisma.activity.findMany({
      where: inPeriod,
      select: { begin: true, distanceM: true },
    });
    for (const trip of dayTrips) {
      const day = dayKeyInTimezone(trip.begin, timeZone);
      const row = book.group({ groupKey: day, groupLabel: day, date: day });
      row.distanceKm = (row.distanceKm ?? 0) + (trip.distanceM ?? 0) / 1000;
    }
    for (const record of records) {
      const day = dayKeyInTimezone(record.performedAt, timeZone);
      book.add({ groupKey: day, groupLabel: day, date: day }, record);
    }
  } else if (config.rowGroupBy === 'DRIVER') {
    const authorIds = [
      ...new Set(records.map((r) => r.createdById).filter((id): id is string => id !== null)),
    ];
    const users =
      authorIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: authorIds } },
            select: { id: true, name: true },
          })
        : [];
    const authorOf = new Map(users.map((u) => [u.id, u.name]));
    // Grouped by who logged the work — the only person a record names. The
    // column says "Performer" for that reason.
    for (const record of records) {
      const name = record.createdById ? (authorOf.get(record.createdById) ?? null) : null;
      const key = record.createdById ?? 'unknown';
      book.add({ groupKey: key, groupLabel: name ?? 'Unknown', driverName: name }, record);
    }
  } else {
    // Plans and per-vehicle kilometres only have a column on this axis.
    const [plans, trips] = await Promise.all([
      // A switched-off plan or a retired vehicle is not coming due: neither
      // counts towards overdue or due soon.
      prisma.maintenancePlan.findMany({
        where: { vehicleId: { in: reportedIds }, isEnabled: true, Vehicle: { archivedAt: null } },
      }),
      prisma.activity.groupBy({ by: ['vehicleId'], where: inPeriod, _sum: { distanceM: true } }),
    ]);
    const distanceKm = new Map(
      trips.map((row) => [row.vehicleId, (row._sum.distanceM ?? 0) / 1000])
    );
    const seeds = new Map(
      reported.map((vehicle) => [
        vehicle.id,
        {
          groupKey: vehicle.id,
          groupLabel: vehicle.name || vehicle.plateNumber,
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          plateNumber: vehicle.plateNumber,
          distanceKm: distanceKm.get(vehicle.id) ?? 0,
        },
      ])
    );
    for (const seed of seeds.values()) book.group(seed);

    const readings = await readingsFor({ prisma }, [...seeds.keys()]);
    const now = new Date();
    for (const plan of plans) {
      const seed = seeds.get(plan.vehicleId);
      if (!seed) continue;
      const row = book.group(seed);
      const reading = readings.get(plan.vehicleId) ?? { odometerMeters: 0, engineSeconds: 0 };
      const standing = standingOf(plan, { ...reading, now });
      row.plans = (row.plans ?? 0) + 1;
      if (standing.status === 'OVERDUE') row.overdue = (row.overdue ?? 0) + 1;
      else if (standing.status === 'DUE_SOON') row.dueSoon = (row.dueSoon ?? 0) + 1;
    }
    for (const record of records) {
      const seed = seeds.get(record.vehicleId);
      if (seed) book.add(seed, record);
    }
  }

  const rows = book.finish();
  if (config.rowGroupBy === 'DATE') rows.sort((a, b) => a.groupKey.localeCompare(b.groupKey));
  else rows.sort((a, b) => b.costTotal - a.costTotal);

  return {
    type: 'MAINTENANCE',
    config,
    rows,
    totals: currencyTotals(rows),
    generatedAt: new Date(),
  };
}
