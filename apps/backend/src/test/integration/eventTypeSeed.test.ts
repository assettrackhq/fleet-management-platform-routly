/**
 * The event-type seed against a database that already holds data: a reseed is
 * what every deploy runs, so anything it overwrites is an operator edit lost
 * on the next release rather than a one-off.
 */

import type { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../lib/prismaClient.js';

const shouldRunIntegrationTests = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = shouldRunIntegrationTests ? describe : describe.skip;

let prisma: PrismaClient;

describeIntegration('seedEventCategories', () => {
  beforeAll(async () => {
    // The same wiring the service uses: Prisma 7 takes its connection from a
    // driver adapter, not from the schema's `DATABASE_URL`.
    if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    prisma = createPrismaClient();
    const { seedEventCategories } = await import('../../../prisma/seed/eventCategories.js');
    await seedEventCategories(prisma);
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
  });

  it('runs twice without changing the trigger side', async () => {
    const { seedEventCategories } = await import('../../../prisma/seed/eventCategories.js');
    const before = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { slug: 'speeding' } });
    await seedEventCategories(prisma);
    const after = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { slug: 'speeding' } });
    expect(after.triggerType).toBe(before.triggerType);
    expect(after.isSystem).toBe(true);
  });

  it('leaves a display edit alone on reseed', async () => {
    const { seedEventCategories } = await import('../../../prisma/seed/eventCategories.js');
    const edited = {
      showOnMap: true,
      showInUnitList: false,
      color: 'event-red',
      icon: 'gauge',
      priority: 55,
      holdMinutes: 5,
    };
    const original = await prisma.eventTypeConfig.findUniqueOrThrow({
      where: { slug: 'speeding' },
      select: { displayConfig: true },
    });
    try {
      await prisma.eventTypeConfig.update({
        where: { slug: 'speeding' },
        data: { displayConfig: edited },
      });

      await seedEventCategories(prisma);

      const reseeded = await prisma.eventTypeConfig.findUniqueOrThrow({
        where: { slug: 'speeding' },
        select: { displayConfig: true },
      });
      expect(reseeded.displayConfig).toEqual(edited);
    } finally {
      await prisma.eventTypeConfig.update({
        where: { slug: 'speeding' },
        data: { displayConfig: original.displayConfig ?? undefined },
      });
    }
  });

  it("leaves a fleet's own event type alone when it owns a system slug", async () => {
    const { seedEventCategories } = await import('../../../prisma/seed/eventCategories.js');
    try {
      // These five slugs were creatable until this release, so this is what an
      // upgrading fleet's database can already look like.
      await prisma.eventTypeConfig.delete({ where: { slug: 'parked' } });
      const owned = await prisma.eventTypeConfig.create({
        data: {
          name: 'Parked (ours)',
          slug: 'parked',
          triggerType: 'RANGE',
          triggerConfig: { field: 'speed', min: 0, max: 1, inRange: true },
          isSystem: false,
        },
      });

      await seedEventCategories(prisma);

      const after = await prisma.eventTypeConfig.findUniqueOrThrow({ where: { id: owned.id } });
      expect(after.isSystem).toBe(false);
      expect(after.triggerType).toBe('RANGE');
      expect(after.triggerConfig).toEqual(owned.triggerConfig);
    } finally {
      // Freeing the slug and reseeding puts the system state back, which is
      // the same path a fleet takes after renaming its own type.
      await prisma.eventTypeConfig.deleteMany({ where: { slug: 'parked' } });
      await seedEventCategories(prisma);
    }
  });

  it('keeps the system states it seeds', async () => {
    const states = await prisma.eventTypeConfig.findMany({
      where: { slug: { in: ['moving', 'idling', 'parked', 'offline', 'in-geofence'] } },
      select: { slug: true, isSystem: true, stateMode: true },
    });
    expect(states).toHaveLength(5);
    for (const state of states) {
      expect(state.isSystem).toBe(true);
      expect(state.stateMode).toBe('STATEFUL');
    }
  });
});
