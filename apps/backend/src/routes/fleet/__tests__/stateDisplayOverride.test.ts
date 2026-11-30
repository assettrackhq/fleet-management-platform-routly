import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { mergeDisplayConfig } from '../../../services/events/displayOverride.js';
import { loadStateDisplays } from '../../../services/fleetStream/activeStates/index.js';

const MOVING = {
  id: 'sys-moving',
  isSystem: true,
  slug: 'moving',
  name: 'Moving',
  triggerType: 'THRESHOLD',
  stateMode: 'STATEFUL',
  displayConfig: { showOnMap: true, showInUnitList: true, color: 'event-green', priority: 10 },
};
const CUSTOM = {
  id: 'custom-fuel',
  isSystem: false,
  slug: 'fuel-low',
  name: 'Fuel low',
  triggerType: 'THRESHOLD',
  stateMode: 'STATEFUL',
  displayConfig: { color: 'event-orange', priority: 40 },
};

/** Two organizations; only org-a has overridden Moving (and, wrongly, a custom type). */
const OVERRIDES = [
  { organizationId: 'org-a', eventTypeId: 'sys-moving', displayConfig: { color: 'event-red' } },
  { organizationId: 'org-a', eventTypeId: 'custom-fuel', displayConfig: { color: 'muted' } },
];

function fakePrisma() {
  return {
    eventTypeConfig: { findMany: async () => [MOVING, CUSTOM] },
    eventTypeDisplayOverride: {
      findMany: async ({ where }: { where: { organizationId: string } }) =>
        OVERRIDES.filter((row) => row.organizationId === where.organizationId),
    },
  } as unknown as PrismaClient;
}

describe('per-organization display of system states', () => {
  it("one organization's override does not reach another", async () => {
    const prisma = fakePrisma();
    const a = await loadStateDisplays(prisma, 'org-a');
    const b = await loadStateDisplays(prisma, 'org-b');

    expect(a.get('moving')?.display.color).toBe('event-red');
    expect(b.get('moving')?.display.color).toBe('event-green');
  });

  it('keeps the default for keys the override does not set', async () => {
    const a = await loadStateDisplays(fakePrisma(), 'org-a');
    expect(a.get('moving')?.display.priority).toBe(10);
  });

  it('ignores an override on a custom type: its own row is the display', async () => {
    const a = await loadStateDisplays(fakePrisma(), 'org-a');
    expect(a.get('fuel-low')?.display.color).toBe('event-orange');
  });

  it('merges shallowly and falls back to the default without an object override', () => {
    expect(mergeDisplayConfig({ color: 'a', priority: 1 }, { color: 'b' })).toEqual({
      color: 'b',
      priority: 1,
    });
    expect(mergeDisplayConfig({ color: 'a' }, undefined)).toEqual({ color: 'a' });
    expect(mergeDisplayConfig({ color: 'a' }, 'junk')).toEqual({ color: 'a' });
    expect(mergeDisplayConfig(null, { color: 'b' })).toEqual({ color: 'b' });
  });
});
