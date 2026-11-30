import { createScriptPrismaClient } from './client.js';
import { seedDeviceTypes } from './seed/deviceTypes.js';
import { seedEventCategories } from './seed/eventCategories.js';
import { seedReportTemplates } from './seed/reportTemplates.js';

/**
 * The reference data the product cannot run without.
 *
 * System report templates are reference definitions, not demo content.
 * Event categories and event types are vocabulary, not content: the trigger
 * engine reads them to know what it may emit, and the UI reads them to know
 * what to call it. They are not installed by `INSERT` statements inside
 * schema migrations, which can only ever be applied once, in one order, and
 * cannot be corrected without another migration.
 *
 * This is safe to run against production and safe to run twice: every row is
 * upserted by its catalogue id or slug. It touches nothing an operator has created — no
 * organisations, no users, no vehicles.
 *
 *   pnpm db:seed:reference
 *
 */
const prisma = createScriptPrismaClient();

async function main() {
  console.log('Installing reference data…');
  await seedDeviceTypes(prisma);
  await seedEventCategories(prisma);
  await seedReportTemplates(prisma);

  const [types, templates] = await Promise.all([
    prisma.eventTypeConfig.count(),
    prisma.reportTemplate.count({ where: { organizationId: null, isDefault: true } }),
  ]);
  console.log(`Done: ${types} event types, ${templates} report templates.`);
}

main()
  .catch((error) => {
    console.error('Reference data failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
