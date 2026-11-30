import { createScriptPrismaClient } from '../prisma/client.js';
import { attachNewDevice, setVehicleIdent } from '../src/services/devices/assignments.js';
import { currentDeviceOf, withDeviceWhere } from '../src/services/devices/identity.js';

const prisma = createScriptPrismaClient();

// Device idents (IMEIs) to sync, loaded from the FLESPI_IDENTS env var
// (comma- or whitespace-separated). Kept out of version control so that no
// real device identifiers are ever committed to the repository. Example:
//   FLESPI_IDENTS="123456789012345 234567890123456" pnpm ops:sync-flespi
const flespiIdents = (process.env.FLESPI_IDENTS ?? '')
  .split(/[\s,]+/)
  .map((ident) => ident.trim())
  .filter(Boolean);

if (flespiIdents.length === 0) {
  console.error(
    'No idents provided. Set FLESPI_IDENTS (comma- or whitespace-separated IMEIs) before running this script.'
  );
  process.exit(1);
}

async function main() {
  console.log('Syncing vehicles with Flespi idents...');
  console.log(`Found ${flespiIdents.length} idents from Flespi`);

  // Which tenant these vehicles belong to. The script predates multi-tenancy
  // and created its group and vehicles without an organisation, which the
  // schema requires — so it failed outright on any current database.
  const orgSlug = process.env.SYNC_ORG_SLUG || 'default';
  const organization = await prisma.organization.findFirst({ where: { slug: orgSlug } });
  if (!organization) {
    console.error(`No organization with slug "${orgSlug}". Set SYNC_ORG_SLUG.`);
    process.exit(1);
  }
  console.log(`Organization: ${organization.name} (${orgSlug})`);

  // Get existing vehicles — this organisation's, not every tenant's.
  const existingVehicles = await prisma.vehicle.findMany({
    where: { organizationId: organization.id },
    select: { id: true, ...currentDeviceOf({ ident: true }), name: true },
  });

  console.log(`Existing vehicles: ${existingVehicles.length}`);

  // Find idents that don't have vehicles yet
  const identOf = (v: (typeof existingVehicles)[number]) => v.deviceAssignments[0]?.device.ident;
  const existingIdents = new Set(existingVehicles.map(identOf).filter(Boolean));
  const newIdents = flespiIdents.filter((ident) => !existingIdents.has(ident));

  console.log(`🆕 New idents to create: ${newIdents.length}`);

  // Create default group if not exists
  let defaultGroup = await prisma.group.findFirst({
    where: { name: 'Fleet', organizationId: organization.id },
  });
  if (!defaultGroup) {
    defaultGroup = await prisma.group.create({
      data: { name: 'Fleet', description: 'Main vehicle fleet', organizationId: organization.id },
    });
    console.log('Created default group: Fleet');
  }

  // Create vehicles for new idents
  let created = 0;
  for (let i = 0; i < newIdents.length; i++) {
    const ident = newIdents[i];
    const vehicleNumber = existingVehicles.length + i + 1;

    await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.create({
        data: {
          name: `Truck ${vehicleNumber.toString().padStart(3, '0')}`,
          plateNumber: `XX${vehicleNumber.toString().padStart(3, '0')}XX`,
          brand: 'Unknown',
          model: 'GPS Tracker',
          groupId: defaultGroup.id,
          organizationId: organization.id,
          fuelTankVolume: 400,
          speedLimit: 90,
        },
      });
      await attachNewDevice(tx, { organizationId: organization.id, vehicleId: vehicle.id, ident });
    });
    created++;
  }

  console.log(`Created ${created} new vehicles`);

  // Update existing vehicles that have no ident yet
  const vehiclesToUpdate = existingVehicles.filter((v) => !identOf(v));
  if (vehiclesToUpdate.length > 0 && newIdents.length === 0) {
    console.log(`Updating ${vehiclesToUpdate.length} vehicles without idents...`);

    // Assign remaining idents to vehicles without them
    const unusedIdents = flespiIdents.filter((ident) => !existingIdents.has(ident));
    for (let i = 0; i < Math.min(vehiclesToUpdate.length, unusedIdents.length); i++) {
      await setVehicleIdent(prisma, {
        organizationId: organization.id,
        vehicleId: vehiclesToUpdate[i].id,
        ident: unusedIdents[i],
      });
      console.log(`  Updated ${vehiclesToUpdate[i].name} with ident ${unusedIdents[i]}`);
    }
  }

  // Summary
  const finalCount = await prisma.vehicle.count({ where: { organizationId: organization.id } });
  const withIdent = await prisma.vehicle.count({
    where: { organizationId: organization.id, ...withDeviceWhere({ ident: { not: null } }) },
  });

  console.log('\nSummary:');
  console.log(`  Total vehicles: ${finalCount}`);
  console.log(`  With ident: ${withIdent}`);
  console.log(`  Without ident: ${finalCount - withIdent}`);
  console.log('\nSync complete!');
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
