/**
 * Fuel module integration tests (#114)
 *
 * The unit's fuel settings resolved over a real database, with a trailer that
 * never calculates fuel, and the recalculation route: its period bounds, its
 * tenant check, and a job that runs in the background and reports back.
 */

import { expect, it } from 'vitest';
import {
  app,
  authHeaders,
  HOUR,
  recalculate,
  resolvedFuel,
  trailerId,
  truckId,
  undeviceId,
} from './fuelModule.fixture.js';
export function cases1() {
  it('resolves a unit layer over the organisation defaults', async () => {
    const org = await app.inject({
      method: 'PUT' as const,
      url: '/v1/analysis-profiles',
      headers: authHeaders(),
      payload: { kind: 'fuel', scope: 'ORGANIZATION', config: { minDrainLiters: 8 } },
    });
    expect(org.statusCode).toBe(200);
    const unit = await app.inject({
      method: 'PUT' as const,
      url: '/v1/analysis-profiles',
      headers: authHeaders(),
      payload: {
        kind: 'fuel',
        scope: 'VEHICLE',
        vehicleId: truckId,
        config: { minFillLiters: 12 },
      },
    });
    expect(unit.statusCode).toBe(200);

    const body = await resolvedFuel(truckId);
    expect(body.config.enabled).toBe(true);
    expect(body.config.minDrainLiters).toBe(8);
    expect(body.config.minFillLiters).toBe(12);
    expect(body.config.maxDrainRateLps).toBe(1);
  });

  it('never calculates fuel for an unpowered unit', async () => {
    const body = await resolvedFuel(trailerId);
    expect(body.config.enabled).toBe(false);
  });

  it('refuses a recalculation longer than raw telemetry is kept', async () => {
    const to = new Date();
    const from = new Date(to.getTime() - 8 * 24 * HOUR);
    const res = await recalculate({
      vehicleId: truckId,
      from: from.toISOString(),
      to: to.toISOString(),
    });
    expect(res.statusCode).toBe(400);
  });

  it('refuses a unit of another organisation', async () => {
    const to = new Date();
    const res = await recalculate({
      vehicleId: 'veh_not_in_this_org',
      from: new Date(to.getTime() - HOUR).toISOString(),
      to: to.toISOString(),
    });
    expect(res.statusCode).toBe(404);
  });

  it('refuses a unit without a device', async () => {
    const to = new Date();
    const res = await recalculate({
      vehicleId: undeviceId,
      from: new Date(to.getTime() - HOUR).toISOString(),
      to: to.toISOString(),
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().detail).toMatch(/no device/);
  });

  it('refuses an unpowered unit for what it is, not for a missing device', async () => {
    const to = new Date();
    const res = await recalculate({
      vehicleId: trailerId,
      from: new Date(to.getTime() - HOUR).toISOString(),
      to: to.toISOString(),
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().detail).toMatch(/unpowered unit has no fuel module/);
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
    expect(started.chunksTotal).toBe(2);

    let status = started;
    for (let i = 0; i < 50 && status.state === 'running'; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const current = await app.inject({
        method: 'GET' as const,
        url: '/v1/fuel/recalculations/current',
        headers: authHeaders(),
      });
      expect(current.statusCode).toBe(200);
      status = current.json().status;
    }
    expect(status.jobId).toBe(started.jobId);
    expect(status.error).toBeUndefined();
    expect(status.state).toBe('done');
    expect(status.chunksDone).toBe(2);
    expect(status.eventsAdded).toBe(0);
  });
}
