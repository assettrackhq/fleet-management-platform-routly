import { DEFAULT_TRIP_PROFILE } from 'fleet-telematics-analytics';
import { describe, expect, it } from 'vitest';
import { AnalysisProfileService } from '../AnalysisProfileService.js';
import { asked, stubPrisma } from './AnalysisProfileService.fixtures.js';

describe('AnalysisProfileService', () => {
  it('survives a cycle in the group tree', async () => {
    const service = new AnalysisProfileService(
      stubPrisma({
        vehicles: [{ id: 'v1', organizationId: 'org1', groupId: 'a' }],
        groups: [
          { id: 'a', parentId: 'b' },
          { id: 'b', parentId: 'a' },
        ],
      })
    );

    // Nothing in the schema stops a parent chain looping; the walk must not hang.
    const { config } = await service.getProfile('trip', 'v1');
    expect(config).toEqual(DEFAULT_TRIP_PROFILE);
  });

  it('resolves many vehicles without asking per vehicle', async () => {
    const service = new AnalysisProfileService(
      stubPrisma({
        vehicles: [
          { id: 'v1', organizationId: 'org1', groupId: null },
          { id: 'v2', organizationId: 'org2', groupId: null },
        ],
        profiles: [
          {
            id: 'p1',
            scope: 'ORGANIZATION',
            organizationId: 'org1',
            groupId: null,
            vehicleId: null,
            config: { speedThreshold: 7 },
          },
        ],
      })
    );

    const profiles = await service.getProfiles('trip', ['v1', 'v2']);
    expect(profiles.get('v1')?.config.speedThreshold).toBe(7);
    expect(profiles.get('v2')?.config.speedThreshold).toBe(DEFAULT_TRIP_PROFILE.speedThreshold);
  });

  it('reads an organisation once and serves the next batch from the cache', async () => {
    asked.count = 0;
    const store = new Map<string, unknown>();
    const cache = {
      getOrSet: async (key: string, load: () => Promise<unknown>) => {
        if (!store.has(key)) store.set(key, await load());
        return store.get(key);
      },
    } as any;
    const service = new AnalysisProfileService(
      stubPrisma({ vehicles: [{ id: 'v1', organizationId: 'org1', groupId: null }] }),
      cache
    );

    await service.getProfiles('trip', ['v1']);
    const afterFirst = asked.count;
    await service.getProfiles('trip', ['v1']);
    await service.getProfiles('scoring', ['v1']);

    expect(afterFirst).toBe(2);
    expect(asked.count).toBe(afterFirst);
  });

  it('returns nothing for an empty request rather than querying', async () => {
    const service = new AnalysisProfileService(
      stubPrisma({ vehicles: [{ id: 'v1', organizationId: 'org1', groupId: null }] })
    );

    expect((await service.getProfiles('trip', [])).size).toBe(0);
  });
});
