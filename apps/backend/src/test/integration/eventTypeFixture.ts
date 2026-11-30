import type { PrismaClient } from '@prisma/client';

/**
 * The id of the system event type with this slug, made if the test database
 * lacks it: it seeds only the state types, and an action hangs off a type.
 */
export async function systemEventTypeId(prisma: PrismaClient, slug: string): Promise<string> {
  const row = await prisma.eventTypeConfig.upsert({
    where: { slug },
    update: {},
    create: {
      name: slug,
      slug,
      domain: 'GENERAL',
      triggerType: 'THRESHOLD',
      triggerConfig: { field: 'itest.threshold', operator: 'gt', value: 1 },
      severity: 'LOW',
      isSystem: true,
    },
  });
  return row.id;
}
