/**
 * Attach tracker idents (IMEIs) to vehicles that do not have one.
 *
 *   FLESPI_IDENTS="Truck 004=123456789012345,Truck 007=234567890123456" \
 *     npx tsx scripts/update-vehicle-idents.ts --org=acme            # show the plan
 *   FLESPI_IDENTS="..." npx tsx scripts/update-vehicle-idents.ts --org=acme --apply
 *
 * The idents stay in the environment rather than in version control, because
 * they identify real hardware.
 *
 * Pairs are the way to use this. Given a bare list, the script has nothing to
 * match on and falls back to pairing the idents with the vehicles in
 * alphabetical order — which is a guess, and a wrong guess puts one vehicle's
 * live telemetry on another's record, where it reads as a real trip. The bare
 * form now says so, prints the whole pairing, and writes nothing until it is
 * re-run with `--apply`.
 *
 * `ident` is unique across the database, so an ident already attached to some
 * other vehicle is reported up front instead of failing halfway through with a
 * constraint violation and a half-applied plan.
 */

import { createScriptPrismaClient } from '../prisma/client.js';
import { setVehicleIdent } from '../src/services/devices/assignments.js';
import { withDeviceWhere } from '../src/services/devices/identity.js';
import { vehiclesWithoutIdent } from './lib/queries.js';
import { flagValue, hasFlag, resolveOrganization } from './lib/scriptCli.js';

const APPLY = hasFlag(process.argv, 'apply');

const entries = (process.env.FLESPI_IDENTS ?? '')
  .split(/[\s,]+/)
  .map((entry) => entry.trim())
  .filter(Boolean);

if (entries.length === 0) {
  console.error(
    'No idents provided. Set FLESPI_IDENTS to "<vehicle name>=<imei>" pairs (comma-separated), or to a bare list of IMEIs.'
  );
  process.exit(1);
}

const paired = entries.filter((entry) => entry.includes('='));
if (paired.length > 0 && paired.length !== entries.length) {
  console.error(
    `Mixed forms in FLESPI_IDENTS: ${paired.length} of ${entries.length} entries name a vehicle. Use one form or the other.`
  );
  process.exit(1);
}

const prisma = createScriptPrismaClient();

interface Assignment {
  id: string;
  name: string;
  ident: string;
}

async function main() {
  const org = await resolveOrganization(prisma, flagValue(process.argv, 'org'));
  console.log(`${org.name} (${org.slug})`);

  const vehicles = await prisma.vehicle.findMany({
    where: vehiclesWithoutIdent(org.id),
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });

  console.log(`${vehicles.length} vehicles without an ident, ${entries.length} idents supplied`);
  if (vehicles.length === 0) {
    console.log('Nothing to do.');
    return;
  }

  const assignments: Assignment[] = [];

  if (paired.length > 0) {
    const byName = new Map(vehicles.map((vehicle) => [vehicle.name, vehicle]));
    for (const entry of entries) {
      const separator = entry.indexOf('=');
      const name = entry.slice(0, separator).trim();
      const ident = entry.slice(separator + 1).trim();
      const vehicle = byName.get(name);
      if (!vehicle) {
        throw new Error(
          `No vehicle named "${name}" is waiting for an ident in ${org.slug}. Check the name, or that it does not already have one.`
        );
      }
      assignments.push({ id: vehicle.id, name, ident });
    }
  } else {
    console.log(
      '\nA bare list of idents. These are paired with the vehicles in alphabetical order,\n' +
        '    which is arbitrary — read the plan below before applying it, or re-run with\n' +
        '    "<vehicle name>=<imei>" pairs.'
    );
    const count = Math.min(vehicles.length, entries.length);
    for (let i = 0; i < count; i++) {
      assignments.push({ id: vehicles[i].id, name: vehicles[i].name, ident: entries[i] });
    }
  }

  // `ident` is unique database-wide, so a collision is with some other tenant's
  // vehicle as often as with this one's.
  const taken = await prisma.device.findMany({
    where: { ident: { in: assignments.map((a) => a.ident) } },
    select: {
      ident: true,
      organizationId: true,
      assignments: {
        where: { endedAt: null },
        take: 1,
        select: { vehicle: { select: { name: true } } },
      },
    },
  });
  if (taken.length > 0) {
    const detail = taken
      .map(
        (v) =>
          `  ${v.ident} is already on "${v.assignments[0]?.vehicle.name ?? 'stock'}"${v.organizationId === org.id ? '' : ' (another organization)'}`
      )
      .join('\n');
    throw new Error(`These idents are not free:\n${detail}`);
  }

  console.log('\nPlan:');
  for (const assignment of assignments) {
    console.log(`  ${assignment.name} → ${assignment.ident}`);
  }

  if (!APPLY) {
    console.log('\nDry run. Nothing was written. Re-run with --apply.');
    return;
  }

  for (const assignment of assignments) {
    await setVehicleIdent(prisma, {
      organizationId: org.id,
      vehicleId: assignment.id,
      ident: assignment.ident,
    });
  }

  const withIdent = await prisma.vehicle.count({
    where: { organizationId: org.id, ...withDeviceWhere({ ident: { not: null } }) },
  });
  const total = await prisma.vehicle.count({ where: { organizationId: org.id } });

  console.log(`\nUpdated ${assignments.length} vehicles`);
  console.log(`${org.slug}: ${withIdent} of ${total} vehicles now carry an ident.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
