import { DEFAULT_TRIP_PROFILE } from 'fleet-telematics-analytics';
import { describe, expect, it } from 'vitest';
import { AnalysisProfileService } from '../AnalysisProfileService.js';
import { stubPrisma } from './AnalysisProfileService.fixtures.js';

describe('AnalysisProfileService', () => {
  it('falls back to the shipped defaults when nothing is configured', async () => {
    const service = new AnalysisProfileService(
      stubPrisma({ vehicles: [{ id: 'v1', organizationId: 'org1', groupId: null }] })
    );

    const { config } = await service.getProfile('trip', 'v1');
    expect(config).toEqual(DEFAULT_TRIP_PROFILE);
  });

  it('applies the organisation override to a vehicle in no group', async () => {
    const service = new AnalysisProfileService(
      stubPrisma({
        vehicles: [{ id: 'v1', organizationId: 'org1', groupId: null }],
        profiles: [
          {
            id: 'p-org',
            scope: 'ORGANIZATION',
            organizationId: 'org1',
            groupId: null,
            vehicleId: null,
            config: { idleTimeoutMs: 1_800_000 },
          },
        ],
      })
    );

    const { config, appliedLayerIds } = await service.getProfile('trip', 'v1');
    expect(config.idleTimeoutMs).toBe(1_800_000);
    expect(appliedLayerIds).toEqual(['p-org@1']);
  });

  it('lets a nested group beat its parent and the organisation', async () => {
    // org -> "vans" -> "reefers"; the reefers idle because the load requires it.
    const service = new AnalysisProfileService(
      stubPrisma({
        vehicles: [{ id: 'v1', organizationId: 'org1', groupId: 'reefers' }],
        groups: [
          { id: 'reefers', parentId: 'vans' },
          { id: 'vans', parentId: null },
        ],
        profiles: [
          {
            id: 'p-org',
            scope: 'ORGANIZATION',
            organizationId: 'org1',
            groupId: null,
            vehicleId: null,
            config: { idleTimeoutMs: 600_000, speedThreshold: 4 },
          },
          {
            id: 'p-vans',
            scope: 'GROUP',
            organizationId: null,
            groupId: 'vans',
            vehicleId: null,
            config: { idleTimeoutMs: 900_000 },
          },
          {
            id: 'p-reefers',
            scope: 'GROUP',
            organizationId: null,
            groupId: 'reefers',
            vehicleId: null,
            config: { idleTimeoutMs: 3_600_000 },
          },
        ],
      })
    );

    const { config, appliedLayerIds } = await service.getProfile('trip', 'v1');
    expect(config.idleTimeoutMs).toBe(3_600_000);
    // The organisation still supplies what no group overrode.
    expect(config.speedThreshold).toBe(4);
    expect(appliedLayerIds).toEqual(['p-org@1', 'p-vans@1', 'p-reefers@1']);
  });

  it('lets a vehicle override beat every group above it', async () => {
    const service = new AnalysisProfileService(
      stubPrisma({
        vehicles: [{ id: 'v1', organizationId: 'org1', groupId: 'g1' }],
        groups: [{ id: 'g1', parentId: null }],
        profiles: [
          {
            id: 'p-group',
            scope: 'GROUP',
            organizationId: null,
            groupId: 'g1',
            vehicleId: null,
            config: { speedThreshold: 8 },
          },
          {
            id: 'p-veh',
            scope: 'VEHICLE',
            organizationId: null,
            groupId: null,
            vehicleId: 'v1',
            config: { speedThreshold: 12 },
          },
        ],
      })
    );

    expect((await service.getProfile('trip', 'v1')).config.speedThreshold).toBe(12);
  });
});
