import { SYSTEM_EVENT_TYPE_SLUGS } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { SYSTEM_CATEGORIES } from '../../../../prisma/seed/eventCategories.js';

/**
 * The clients name the shipped event types from `SYSTEM_EVENT_TYPE_SLUGS`, so
 * it has to be exactly what the seed creates. The alert labels once drifted to
 * a dash-cased vocabulary of their own (#290), and against the real API every
 * shipped alert fell back to its generic label.
 */
describe('system event-type slugs', () => {
  it('lists exactly the slugs the seed creates', () => {
    const seeded = SYSTEM_CATEGORIES.flatMap((category) =>
      category.eventTypes.map((eventType) => eventType.slug)
    );
    expect([...SYSTEM_EVENT_TYPE_SLUGS].sort()).toEqual([...seeded].sort());
  });
});
