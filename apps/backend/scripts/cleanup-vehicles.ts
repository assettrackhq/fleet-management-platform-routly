/**
 * Remove the vehicles that carry no device, and optionally number what is left.
 *
 *   npx tsx scripts/cleanup-vehicles.ts --org=acme            # show what it would do
 *   npx tsx scripts/cleanup-vehicles.ts --org=acme --apply    # delete the empty rows
 *   npx tsx scripts/cleanup-vehicles.ts --org=acme --apply --rename
 *
 * Three things were wrong with the version this replaces, and they compounded.
 *
 * It filtered on `flespiDeviceId`, a field renamed to `providerDeviceId` when
 * the ingestion stopped being Flespi-only. Prisma rejects an unknown key at
 * runtime — `PrismaClientValidationError` before it opens a connection — so the
 * script had been dead on arrival, and the type checker could not say so: a
 * stray key inside a `where` passes through Prisma's generic inference
 * unexamined.
 *
 * That dead first step was hiding the second: a `deleteMany` with no
 * organisation filter, followed by renaming every vehicle in the database to
 * `Truck 001` with an invented plate. On a multi-tenant install, run by whoever
 * fixed the field name, it would have renamed other people's fleets.
 *
 * And it wrote on sight. There is now a dry run, it is the default, and the
 * renaming — the part that changes what every dashboard and report shows — is
 * opt-in on top of it.
 */

import { createScriptPrismaClient } from '../prisma/client.js';
import { localAttachmentStorage, removeStoredFiles } from '../src/services/storage/index.js';
import { vehiclesWithIdent, vehiclesWithoutDevice } from './lib/queries.js';
import { flagValue, hasFlag, resolveOrganization } from './lib/scriptCli.js';

const APPLY = hasFlag(process.argv, 'apply');
const RENAME = hasFlag(process.argv, 'rename');

const prisma = createScriptPrismaClient();

async function main() {
  const org = await resolveOrganization(prisma, flagValue(process.argv, 'org'));
  console.log(`${org.name} (${org.slug})\n`);

  // A vehicle with neither an ident nor a provider device id has no tracker
  // behind it and never will until someone edits it: nothing can arrive for a
  // row that no device reports as.
  const empty = await prisma.vehicle.findMany({
    where: vehiclesWithoutDevice(org.id),
    select: { id: true, name: true, plateNumber: true },
    orderBy: { createdAt: 'asc' },
  });

  console.log(`Step 1: ${empty.length} vehicles with no device`);
  for (const vehicle of empty.slice(0, APPLY ? empty.length : 10)) {
    console.log(`  ${vehicle.name} (${vehicle.plateNumber})`);
  }
  if (!APPLY && empty.length > 10) console.log(`  ... and ${empty.length - 10} more`);

  const tracked = await prisma.vehicle.findMany({
    where: vehiclesWithIdent(org.id),
    select: { id: true, name: true, plateNumber: true },
    orderBy: { createdAt: 'asc' },
  });

  // Sequential numbering in creation order. It is a placeholder scheme for a
  // fleet nobody has named yet, which is why it has to be asked for: on a fleet
  // that does carry real registrations it destroys them.
  const renames = tracked
    .map((vehicle, index) => {
      const num = (index + 1).toString().padStart(3, '0');
      return { ...vehicle, newName: `Truck ${num}`, newPlate: `T${num}TZA` };
    })
    .filter((v) => v.name !== v.newName || v.plateNumber !== v.newPlate);

  if (RENAME) {
    console.log(`\nStep 2: ${renames.length} of ${tracked.length} vehicles would be renumbered`);
    for (const vehicle of renames.slice(0, APPLY ? renames.length : 10)) {
      console.log(
        `  ${vehicle.name} (${vehicle.plateNumber}) -> ${vehicle.newName} (${vehicle.newPlate})`
      );
    }
    if (!APPLY && renames.length > 10) console.log(`  ... and ${renames.length - 10} more`);
  } else if (tracked.length > 0) {
    console.log(`\nStep 2: skipped. ${tracked.length} vehicles keep their names (pass --rename).`);
  }

  if (!APPLY) {
    console.log('\nDry run. Nothing was written. Re-run with --apply.');
    return;
  }

  if (empty.length > 0) {
    // The vehicle's service records and their attachment rows go with it by
    // cascade; the files on disk do not, so their keys are read first and
    // removed once the rows are gone.
    const files = await prisma.maintenanceAttachment.findMany({
      where: { record: { Vehicle: vehiclesWithoutDevice(org.id) } },
      select: { storageKey: true },
    });
    const deleted = await prisma.vehicle.deleteMany({
      where: vehiclesWithoutDevice(org.id),
    });
    console.log(`\nDeleted ${deleted.count} empty vehicles`);
    const left = await removeStoredFiles(
      localAttachmentStorage(),
      files.map((file) => file.storageKey)
    );
    for (const { key, error } of left) console.warn(`Attachment file left: ${key}`, error);
  }

  if (RENAME) {
    for (const vehicle of renames) {
      await prisma.vehicle.update({
        where: { id: vehicle.id },
        data: { name: vehicle.newName, plateNumber: vehicle.newPlate },
      });
    }
    console.log(`Renumbered ${renames.length} vehicles`);
  }

  const remaining = await prisma.vehicle.count({ where: { organizationId: org.id } });
  console.log(`\n${org.slug} now holds ${remaining} vehicles.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
