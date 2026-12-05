/**
 * Register the trackers that are reporting telemetry but have no vehicle.
 *
 * A message from an unknown device is normalized, stored, and then dropped
 * before any calculator sees it — no trip, no idle period, no fuel event, no
 * eco-score. Nothing reports the drop, so a tracker without a Vehicle row sends
 * telemetry that goes nowhere until it is registered. This is what closes that.
 *
 *   npx tsx scripts/register-devices.ts --org=acme                  # show what it would do
 *   npx tsx scripts/register-devices.ts --org=acme --apply          # create the missing vehicles
 *   npx tsx scripts/register-devices.ts --org=acme --apply --rename # also replace "Truck 001"/"XX001XX"
 *
 * `--org` may be left out on an install that has exactly one organisation.
 *
 * Safe to re-run: a device that already has a vehicle is left alone, so this
 * can be run again whenever new trackers appear on the account.
 *
 * The details it invents — plate, make, model, year, colour, tank size — are
 * placeholders, derived from the IMEI so that a given device always produces
 * the same record and each row can be traced back to its tracker. They exist so
 * the fleet reads like a fleet instead of a numbered list; replace them with the
 * real registration data when it is available. Nothing generated here feeds a
 * calculation: under this fleet's sensor mapping fuel arrives already in litres,
 * so `fuelTankVolume` is documentation. Speed limit is deliberately left at the
 * fleet's existing 90 km/h, because that one does change which speeding events
 * fire.
 */

import { createClient } from '@clickhouse/client';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { createClickhouseTelemetryStore } from 'fleet-telematics-engine/clickhouse';
import { createPostgresTelemetryStore } from 'fleet-telematics-engine/postgres';
import { createScriptPrismaClient } from '../prisma/client.js';
import { attachNewDevice } from './lib/deviceAssignments.js';
import { placeholderFor } from './lib/fleetPlaceholders.js';
import { flagValue, hasFlag, positiveInteger, resolveOrganization } from './lib/scriptCli.js';

const APPLY = hasFlag(process.argv, 'apply');
const RENAME = hasFlag(process.argv, 'rename');
const DAYS = positiveInteger(flagValue(process.argv, 'days'), 30, '--days');

/** Refuse to mass-create beyond this without a deliberate override. */
const SANITY_LIMIT = 500;

const prisma = createScriptPrismaClient();

// Same selection rule as the server's telemetry plugin: only an exact
// `postgres` picks Postgres, anything else is ClickHouse.
const clickhouse =
  process.env.TELEMETRY_BACKEND === 'postgres'
    ? null
    : createClient({
        url:
          process.env.CLICKHOUSE_URL ||
          `http://${process.env.CLICKHOUSE_HOST || 'localhost'}:${process.env.CLICKHOUSE_PORT || '8123'}`,
        username: process.env.CLICKHOUSE_USER || 'default',
        password: process.env.CLICKHOUSE_PASSWORD || '',
        database: process.env.CLICKHOUSE_DATABASE || 'routly',
      });

const telemetry: TelemetryStore = clickhouse
  ? createClickhouseTelemetryStore({ client: clickhouse })
  : createPostgresTelemetryStore({
      sql: { query: (text, params) => prisma.$queryRawUnsafe(text, ...params) },
    });

async function main() {
  const org = await resolveOrganization(prisma, flagValue(process.argv, 'org'));
  console.log(`Organization: ${org.name} (${org.slug})`);

  // A device row is global (its ident is unique across organisations), so a
  // tracker registered anywhere, or parked in a partner pool, is not this
  // script's to claim.
  const registered = await prisma.device
    .findMany({ where: { ident: { not: null } }, select: { ident: true } })
    .then((rows) => rows.map((row) => row.ident as string));

  const [missing, vehicles, group] = await Promise.all([
    telemetry.getDeviceActivity(DAYS, { excluding: registered }),
    prisma.vehicle
      .findMany({
        where: { organizationId: org.id },
        select: {
          id: true,
          name: true,
          plateNumber: true,
          organizationId: true,
          deviceAssignments: {
            where: { endedAt: null },
            take: 1,
            select: { device: { select: { ident: true } } },
          },
        },
      })
      .then((rows) =>
        rows.map(({ deviceAssignments, ...vehicle }) => ({
          ...vehicle,
          ident: deviceAssignments[0]?.device.ident ?? null,
        }))
      ),
    prisma.group.findFirst({
      where: { name: 'Fleet', organizationId: org.id },
      select: { id: true },
    }),
  ]);

  console.log(
    `${missing.length} unregistered trackers reporting in the last ${DAYS} days (${registered.length} devices already registered).`
  );

  if (missing.length > SANITY_LIMIT) {
    throw new Error(`${missing.length} is more than this script will create in one go.`);
  }

  const rows = missing.map((device) => ({
    ident: device.ident,
    organizationId: org.id,
    groupId: group?.id ?? null,
    ...placeholderFor(device.ident),
    speedLimit: 90,
    archivedAt: null,
  }));

  for (const row of rows.slice(0, APPLY ? rows.length : 10)) {
    console.log(
      `  ${row.ident}  ${row.plateNumber.padEnd(11)} ${row.brand} ${row.model}, ${row.year}, ${row.color}, ${row.fuelTankVolume} L`
    );
  }
  if (!APPLY && rows.length > 10) console.log(`  ... and ${rows.length - 10} more`);

  // Existing rows were seeded as "Truck 001" / "XX001XX". Renaming them is
  // opt-in: it changes what every dashboard and report shows.
  const placeholders = vehicles.filter(
    (v) => v.ident && /^Truck \d+$/.test(v.name) && /^XX\d+XX$/.test(v.plateNumber)
  );
  if (placeholders.length > 0) {
    console.log(
      `\n${placeholders.length} existing vehicles still carry seeded names${RENAME ? ', renaming them' : ' (pass --rename to replace them)'}.`
    );
  }

  if (!APPLY) {
    console.log('\nDry run. Nothing was written. Re-run with --apply.');
    return;
  }

  if (rows.length > 0) {
    for (const { ident, ...row } of rows) {
      await prisma.$transaction(async (tx) => {
        const vehicle = await tx.vehicle.create({ data: row });
        await attachNewDevice(tx, {
          organizationId: row.organizationId,
          vehicleId: vehicle.id,
          ident,
        });
      });
    }
    console.log(`\nCreated ${rows.length} vehicles.`);
  }

  if (RENAME && placeholders.length > 0) {
    let renamed = 0;
    for (const vehicle of placeholders) {
      await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: placeholderFor(vehicle.ident!),
      });
      renamed++;
    }
    console.log(`Renamed ${renamed} seeded vehicles.`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await clickhouse?.close();
  });
