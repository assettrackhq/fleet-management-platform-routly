import { createScriptPrismaClient } from '../../../prisma/client.js';
import { seedDeviceTypes } from '../../../prisma/seed/deviceTypes.js';
import { seedEventCategories } from '../../../prisma/seed/eventCategories.js';
import { seedReportTemplates } from '../../../prisma/seed/reportTemplates.js';

/**
 * The reference data a fresh database does not hold. The baseline migration
 * creates tables only, and the catalogue (device types, event vocabulary,
 * system report templates) is installed by `pnpm db:seed:reference`, which is
 * what a deployment runs too. Idempotent: every row is upserted by its id.
 */
export default async function setup(): Promise<void> {
  if (process.env.RUN_INTEGRATION_TESTS !== 'true') return;
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  const prisma = createScriptPrismaClient();
  try {
    await seedDeviceTypes(prisma);
    await seedEventCategories(prisma);
    await seedReportTemplates(prisma);
  } finally {
    await prisma.$disconnect();
  }
}
