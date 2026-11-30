import type { Prisma, PrismaClient } from '@prisma/client';
import { diagnosticsCategory } from './eventCategoryData/diagnostics.js';
import { engineCategory } from './eventCategoryData/engine.js';
import { fuelCategory } from './eventCategoryData/fuel.js';
import { geofencesCategory } from './eventCategoryData/geofences.js';
import { systemStatesCategory } from './eventCategoryData/systemStates.js';
import { tripsCategory } from './eventCategoryData/trips.js';
import { violationsCategory } from './eventCategoryData/violations.js';
import type { CategoryDefinition } from './eventCategoryTypes.js';

// ============================================
// System Event Categories
// ============================================

export const SYSTEM_CATEGORIES: CategoryDefinition[] = [
  systemStatesCategory,
  tripsCategory,
  violationsCategory,
  fuelCategory,
  engineCategory,
  geofencesCategory,
  diagnosticsCategory,
];

// ============================================
// Seed Function
// ============================================

export async function seedEventCategories(prisma: PrismaClient): Promise<void> {
  console.log('Seeding event types...');

  for (const category of SYSTEM_CATEGORIES) {
    console.log(`  Group: ${category.name}`);

    // Upsert event types for this category
    for (const eventType of category.eventTypes) {
      const triggerSide = {
        domain: category.domain,
        triggerType: eventType.triggerType,
        triggerConfig: eventType.triggerConfig as Prisma.InputJsonValue,
        stateMode: eventType.stateMode ?? null,
        isSystem: true,
        isActive: true,
      };
      const displaySide = {
        name: eventType.name,
        description: eventType.description,
        outputConfig: eventType.outputConfig as Prisma.InputJsonValue,
        severity: eventType.severity,
      };
      // Seeded once, on create, and never again. `displayConfig` is the one
      // thing on an event type that is purely the operator's — whether the
      // state draws, in which colour, at which priority — so writing it on
      // every reseed erased those edits on the next deploy for every category
      // that had not opted into `preserveDisplay`.
      const displayConfigSide =
        eventType.displayConfig !== undefined
          ? { displayConfig: eventType.displayConfig as Prisma.InputJsonValue }
          : {};
      // The five system-state slugs were creatable until this release, so a
      // fleet may already own an event type called `moving`. Adopting it —
      // `isSystem: true` plus an empty trigger config — would make it
      // uneditable and stop it firing, since the ingest loop skips these
      // slugs. The migration refuses the same way, in its ON CONFLICT.
      if (category.preserveDisplay) {
        const existing = await prisma.eventTypeConfig.findUnique({
          where: { slug: eventType.slug },
          select: { isSystem: true },
        });
        if (existing && !existing.isSystem) {
          console.log(
            `    Skipped system state '${eventType.slug}': this fleet already owns that slug`
          );
          continue;
        }
      }
      await prisma.eventTypeConfig.upsert({
        where: { slug: eventType.slug },
        update: category.preserveDisplay ? triggerSide : { ...triggerSide, ...displaySide },
        create: {
          slug: eventType.slug,
          ...triggerSide,
          ...displaySide,
          ...displayConfigSide,
        },
      });

      console.log(`    Created/updated event type: ${eventType.name}`);
    }
  }

  console.log('Event types seeded successfully!');
}
