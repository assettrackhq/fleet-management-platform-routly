/**
 * The current driver, from one source: the open interval on both endpoints that serve it.
 */

import { describe, expect, it } from 'vitest';
import { cd, currentDriverFixture, listRows, liveRows } from './currentDriver.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Current driver', () => {
  currentDriverFixture('test-current-driver-endpoints');

  it('serves the open interval on /v1/fleet/live, null when nobody drives', async () => {
    const {
      keyVehicleId,
      manualVehicleId,
      thirdVehicleId,
      driverlessVehicleId,
      annaId,
      borisId,
      cezaryId,
    } = cd;
    const byId = new Map((await liveRows()).map((row) => [row.id, row.currentDriver]));

    expect(byId.get(keyVehicleId)).toEqual({
      id: annaId,
      name: 'Anna',
      since: '2026-10-07T06:00:00.000Z',
      source: 'DEVICE_KEY',
    });
    expect(byId.get(manualVehicleId)).toEqual({
      id: borisId,
      name: 'Boris',
      since: '2026-10-07T07:00:00.000Z',
      source: 'MANUAL',
    });
    expect(byId.get(thirdVehicleId)).toEqual({
      id: cezaryId,
      name: 'Cezary',
      since: '2026-10-07T08:00:00.000Z',
      source: 'MANUAL',
    });
    expect(byId.get(driverlessVehicleId)).toBeNull();
  });

  it('serves the same answer on the list items', async () => {
    const { keyVehicleId, thirdVehicleId, driverlessVehicleId, annaId, cezaryId } = cd;
    const byId = new Map((await listRows()).data.map((row) => [row.id, row.currentDriver]));

    expect(byId.get(keyVehicleId)?.id).toBe(annaId);
    expect(byId.get(thirdVehicleId)).toEqual({
      id: cezaryId,
      name: 'Cezary',
      since: '2026-10-07T08:00:00.000Z',
      source: 'MANUAL',
    });
    expect(byId.get(driverlessVehicleId)).toBeNull();
  });
});
