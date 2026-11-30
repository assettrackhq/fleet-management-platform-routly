import { createScriptPrismaClient } from './client.js';
import { seedDeviceTypes } from './seed/deviceTypes.js';
import { seedEventCategories } from './seed/eventCategories.js';
import { createEventsForVehicles } from './seed/events.js';
import { createDrivers, createGroups, createVehicles } from './seed/fleet.js';
import {
  ACME_DRIVERS,
  ACME_VEHICLES,
  DEMO_FLEET_DRIVERS,
  DEMO_FLEET_VEHICLES,
  seedOrganizations,
} from './seed/organizations.js';
import { seedReportTemplates } from './seed/reportTemplates.js';
import { seedSensorMappings } from './seed/sensorMappings.js';

const prisma = createScriptPrismaClient();

async function clearDatabase() {
  await prisma.event.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.driver.deleteMany();
  await prisma.group.deleteMany();
  await prisma.user.deleteMany();
  await prisma.geofence.deleteMany();
  await prisma.eventTypeConfig.deleteMany();
  await prisma.reportTemplate.deleteMany();
}

async function main() {
  // Fail closed: this seed wipes every operator-created row before inserting
  // demo data. Refuse against production unless explicitly overridden.
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DESTRUCTIVE_SEED !== '1') {
    throw new Error(
      'Refusing to seed: clearDatabase() would wipe production data. ' +
        'Set ALLOW_DESTRUCTIVE_SEED=1 to override.'
    );
  }

  console.log('Seeding database...');

  await clearDatabase();
  console.log('Cleared existing data');

  // Create organizations and users
  const orgs = await seedOrganizations(prisma);
  const demoFleetOrg = orgs.find((o) => o.slug === 'demo-fleet')!;
  const acmeOrg = orgs.find((o) => o.slug === 'acme-logistics')!;
  console.log(`Created ${orgs.length} organizations with users`);

  // Seed event categories (global)
  await seedDeviceTypes(prisma);
  await seedEventCategories(prisma);
  console.log('Seeded event categories and types');

  // System sensor mappings (global). Upsert: reruns never overwrite a row an
  // operator may have corrected after the stage-0 recon.
  await seedSensorMappings(prisma);
  console.log('Seeded system sensor mappings');

  // Demo Fleet: full data
  const demoGroups = await createGroups(prisma, demoFleetOrg.id);
  console.log(`Created ${demoGroups.length} groups for Demo Fleet`);

  const demoDrivers = await createDrivers(prisma, DEMO_FLEET_DRIVERS, demoFleetOrg.id);
  console.log(`Created ${demoDrivers.length} drivers for Demo Fleet`);

  const demoVehicles = await createVehicles(
    prisma,
    DEMO_FLEET_VEHICLES,
    demoFleetOrg.id,
    demoDrivers,
    demoGroups
  );
  console.log(`Created ${demoVehicles.length} vehicles for Demo Fleet`);

  const { eventCount, tripCount } = await createEventsForVehicles(prisma, demoVehicles);
  console.log(`Created ${eventCount} events and ${tripCount} trips for Demo Fleet`);

  // Acme Logistics: minimal data
  const acmeDrivers = await createDrivers(prisma, ACME_DRIVERS, acmeOrg.id);
  console.log(`Created ${acmeDrivers.length} driver for Acme Logistics`);

  const acmeVehicles = await createVehicles(
    prisma,
    ACME_VEHICLES,
    acmeOrg.id,
    acmeDrivers,
    [],
    100
  );
  console.log(`Created ${acmeVehicles.length} vehicles for Acme Logistics`);

  // Report templates (global)
  await seedReportTemplates(prisma);
  console.log('Created report templates');

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
