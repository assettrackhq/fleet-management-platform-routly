import { createScriptPrismaClient } from './client.js';
import { seedEventCategories } from './seed/eventCategories.js';

const prisma = createScriptPrismaClient();

async function main() {
  console.log('Seeding event categories and types (safe - no data deletion)...');

  await seedEventCategories(prisma);

  // Log counts
  const typeCount = await prisma.eventTypeConfig.count();

  console.log(`\nResult:`);
  console.log(`  Event Types: ${typeCount}`);
  console.log('\nDone!');
}

main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
