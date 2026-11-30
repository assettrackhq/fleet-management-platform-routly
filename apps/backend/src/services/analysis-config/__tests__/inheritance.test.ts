import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { explainProfile } from '../inheritance.js';

/**
 * Where each value comes from (#115): the nearest rung that sets a key wins,
 * an ancestor group is named, and the target's own layer is told apart from
 * what it inherits.
 */

const rows = [
  {
    id: 'org',
    scope: 'ORGANIZATION',
    organizationId: 'o1',
    groupId: null,
    vehicleId: null,
    version: 1,
    config: { idleTimeoutMs: 900_000, speedThreshold: 5 },
  },
  {
    id: 'parent',
    scope: 'GROUP',
    organizationId: null,
    groupId: 'g-parent',
    vehicleId: null,
    version: 2,
    config: { speedThreshold: 6 },
  },
  {
    id: 'child',
    scope: 'GROUP',
    organizationId: null,
    groupId: 'g-child',
    vehicleId: null,
    version: 1,
    config: { minTripDistanceKm: 1 },
  },
  {
    id: 'van',
    scope: 'VEHICLE',
    organizationId: null,
    groupId: null,
    vehicleId: 'v1',
    version: 3,
    config: { idleTimeoutMs: 300_000 },
  },
  {
    id: 'other-org',
    scope: 'ORGANIZATION',
    organizationId: 'o2',
    groupId: null,
    vehicleId: null,
    version: 1,
    config: { maxGapMs: 60_000 },
  },
];

function prisma(assetClass = 'POWERED') {
  return {
    vehicle: { findUnique: async () => ({ groupId: 'g-child', assetClass }) },
    group: {
      findMany: async () => [
        { id: 'g-parent', name: 'Reefers', parentId: null },
        { id: 'g-child', name: 'North', parentId: 'g-parent' },
      ],
    },
    analysisProfile: { findMany: async () => rows },
  } as unknown as PrismaClient;
}

describe('explainProfile', () => {
  it('names the rung behind every field of a unit', async () => {
    const result = await explainProfile(prisma(), 'trip', {
      scope: 'VEHICLE',
      organizationId: 'o1',
      vehicleId: 'v1',
    });
    expect(result.config).toMatchObject({
      idleTimeoutMs: 300_000,
      speedThreshold: 6,
      minTripDistanceKm: 1,
      maxGapMs: 0,
    });
    expect(result.sources.idleTimeoutMs).toEqual({ scope: 'VEHICLE' });
    expect(result.sources.speedThreshold).toEqual({
      scope: 'GROUP',
      groupId: 'g-parent',
      groupName: 'Reefers',
    });
    expect(result.sources.minTripDistanceKm).toMatchObject({ scope: 'GROUP', groupName: 'North' });
    expect(result.sources.maxGapMs).toEqual({ scope: 'SYSTEM' });

    // Without its own layer the unit would wait the organisation's 15 minutes.
    expect(result.inherited.idleTimeoutMs).toBe(900_000);
    expect(result.inheritedSources.idleTimeoutMs).toEqual({ scope: 'ORGANIZATION' });
    expect(result.own).toEqual({ id: 'van', config: { idleTimeoutMs: 300_000 }, version: 3 });
  });

  it("treats a group's own layer as its own, and its parent's as inherited", async () => {
    const result = await explainProfile(prisma(), 'trip', {
      scope: 'GROUP',
      organizationId: 'o1',
      groupId: 'g-child',
    });
    expect(result.own?.id).toBe('child');
    expect(result.inherited.minTripDistanceKm).toBe(0.3);
    expect(result.sources.minTripDistanceKm).toEqual({
      scope: 'GROUP',
      groupId: 'g-child',
      groupName: 'North',
    });
    expect(result.inheritedSources.speedThreshold).toMatchObject({ groupName: 'Reefers' });
  });

  it('never offers an unpowered unit ignition', async () => {
    const result = await explainProfile(prisma('UNPOWERED'), 'trip', {
      scope: 'VEHICLE',
      organizationId: 'o1',
      vehicleId: 'v1',
    });
    expect(result.config.detection).toEqual(['speed']);
    expect(result.inherited.detection).toEqual(['speed']);
  });
});
