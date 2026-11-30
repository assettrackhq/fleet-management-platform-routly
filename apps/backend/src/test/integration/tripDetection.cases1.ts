/**
 * Trip detection integration tests (#115)
 *
 * A group's and a unit's trip layers over a real database, the inheritance
 * endpoint naming the rung behind every value, a trailer that never detects
 * by ignition, and the trip recalculation route on the shared job runner.
 */

import { expect, it } from 'vitest';
import {
  app,
  authHeaders,
  groupId,
  HOUR,
  inheritance,
  put,
  recalculate,
  trailerId,
  truckId,
} from './tripDetection.fixture.js';
export function cases1() {
  it('names the rung behind each value of a unit', async () => {
    expect(
      (await put({ scope: 'ORGANIZATION', config: { idleTimeoutMs: 900_000 } })).statusCode
    ).toBe(200);
    expect(
      (
        await put({
          scope: 'GROUP',
          groupId,
          config: { minTripDistanceKm: 0.5, maxGapMs: 1_800_000 },
        })
      ).statusCode
    ).toBe(200);
    expect(
      (await put({ scope: 'VEHICLE', vehicleId: truckId, config: { speedThreshold: 5 } }))
        .statusCode
    ).toBe(200);

    const body = await inheritance(`&vehicleId=${truckId}`);
    expect(body.scope).toBe('VEHICLE');
    expect(body.config.speedThreshold).toBe(5);
    expect(body.config.minTripDistanceKm).toBe(0.5);
    expect(body.config.idleTimeoutMs).toBe(900_000);
    expect(body.config.detection).toEqual(['ignition', 'speed']);
    expect(body.inherited.speedThreshold).toBe(3);
    expect(body.sources.speedThreshold.scope).toBe('VEHICLE');
    expect(body.sources.minTripDistanceKm).toMatchObject({
      scope: 'GROUP',
      groupId,
      groupName: 'North',
    });
    expect(body.sources.idleTimeoutMs.scope).toBe('ORGANIZATION');
    expect(body.sources.minMovingMs.scope).toBe('SYSTEM');
    expect(body.own.config).toEqual({ speedThreshold: 5 });
  });

  it('explains a group against the organisation alone', async () => {
    const body = await inheritance(`&groupId=${groupId}`);
    expect(body.scope).toBe('GROUP');
    expect(body.config.maxGapMs).toBe(1_800_000);
    expect(body.inherited.maxGapMs).toBe(0);
    expect(body.sources.maxGapMs).toMatchObject({ scope: 'GROUP', groupId });
    expect(body.inheritedSources.idleTimeoutMs.scope).toBe('ORGANIZATION');
  });

  it('never detects a trailer by ignition', async () => {
    const body = await inheritance(`&vehicleId=${trailerId}`);
    expect(body.config.detection).toEqual(['speed']);
    expect(body.config.ignitionSensor).toBeNull();
    expect(body.config.minTripDistanceKm).toBe(0.5);
  });

  it('refuses a layer that detects by nothing', async () => {
    const res = await put({ scope: 'VEHICLE', vehicleId: truckId, config: { detection: [] } });
    expect(res.statusCode).toBe(400);
  });

  it('refuses a group of another organisation', async () => {
    const res = await app.inject({
      method: 'GET' as const,
      url: '/v1/analysis-profiles/inheritance?kind=trip&groupId=grp_not_in_this_org',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });

  it('refuses a recalculation longer than raw telemetry is kept', async () => {
    const to = new Date();
    const res = await recalculate({
      vehicleId: truckId,
      from: new Date(to.getTime() - 8 * 24 * HOUR).toISOString(),
      to: to.toISOString(),
    });
    expect(res.statusCode).toBe(400);
  });

  it('refuses a unit without a device', async () => {
    const to = new Date();
    const res = await recalculate({
      vehicleId: trailerId,
      from: new Date(to.getTime() - HOUR).toISOString(),
      to: to.toISOString(),
    });
    expect(res.statusCode).toBe(400);
  });

  it('runs a recalculation in the background and reports when it finishes', async () => {
    const to = new Date();
    const res = await recalculate({
      vehicleId: truckId,
      from: new Date(to.getTime() - 12 * HOUR).toISOString(),
      to: to.toISOString(),
    });
    expect(res.statusCode).toBe(202);
    const started = res.json();
    expect(started.vehicleId).toBe(truckId);

    let status = started;
    for (let i = 0; i < 50 && status.state === 'running'; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const current = await app.inject({
        method: 'GET' as const,
        url: '/v1/trips/recalculations/current',
        headers: authHeaders(),
      });
      expect(current.statusCode).toBe(200);
      status = current.json().status;
    }
    expect(status.jobId).toBe(started.jobId);
    expect(status.error).toBeUndefined();
    expect(status.state).toBe('done');
    expect(status.chunksDone).toBe(status.chunksTotal);
    expect(status.eventsAdded).toBe(0);
  });
}
