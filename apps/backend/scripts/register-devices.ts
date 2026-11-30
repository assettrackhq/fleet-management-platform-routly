import { attachNewDevice } from '../src/services/devices/assignments.js';
import {
  currentDeviceOf,
  deviceIdentitySelect,
  withDeviceIdentity,
} from '../src/services/devices/identity.js';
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

import { placeholderFor } from '../src/lib/fleetPlaceholders.js';
import { createPrismaClient } from '../src/lib/prismaClient.js';
import { createClickhouseClient } from '../src/plugins/clickhouse/client.js';
import { flagValue, hasFlag, positiveInteger, resolveOrganization } from './lib/scriptCli.js';

const APPLY = hasFlag(process.argv, 'apply');
const RENAME = hasFlag(process.argv, 'rename');
// Interpolated into the ClickHouse query below, so it is checked here rather
// than arriving there as `INTERVAL NaN DAY`.
const DAYS = positiveInteger(flagValue(process.argv, 'days'), 30, '--days');

/** Refuse to mass-create beyond this without a deliberate override. */
const SANITY_LIMIT = 500;

const prisma = createPrismaClient();
const clickhouse = createClickhouseClient({
  url: process.env.CLICKHOUSE_URL,
  host: process.env.CLICKHOUSE_HOST || 'localhost',
  port: parseInt(process.env.CLICKHOUSE_PORT || '8123', 10),
  username: process.env.CLICKHOUSE_USER || 'default',
  password: process.env.CLICKHOUSE_PASSWORD || '',
  database: process.env.CLICKHOUSE_DATABASE || 'routly',
});

/** Trackers that have reported in the window, busiest first. */
async function reportingIdents(): Promise<
  Array<{ ident: string; rows: number; lastSeen: string }>
> {
  const result = await clickhouse.query({
    query: `
      SELECT ident, count() AS rows, max(timestamp) AS lastSeen
      FROM telemetry
      WHERE timestamp > now() - INTERVAL ${DAYS} DAY AND ident != ''
      GROUP BY ident
      ORDER BY rows DESC`,
    format: 'JSONEachRow',
  });
  return result.json();
}

async function main() {
  const org = await resolveOrganization(prisma, flagValue(process.argv, 'org'));
  console.log(`Organization: ${org.name} (${org.slug})`);

  const [devices, vehicles, group] = await Promise.all([
    reportingIdents(),
    prisma.vehicle
      .findMany({
        where: { organizationId: org.id },
        select: {
          id: true,
          ...currentDeviceOf(deviceIdentitySelect.select),
          name: true,
          plateNumber: true,
          organizationId: true,
        },
      })
      .then((rows) => rows.map(withDeviceIdentity)),
    prisma.group.findFirst({
      where: { name: 'Fleet', organizationId: org.id },
      select: { id: true },
    }),
  ]);

  const known = new Set(vehicles.map((v) => v.ident).filter(Boolean) as string[]);
  const missing = devices.filter((d) => !known.has(d.ident));

  console.log(
    `${devices.length} trackers reporting in the last ${DAYS} days, ${known.size} already registered, ${missing.length} to create.`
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
    await clickhouse.close();
  });
