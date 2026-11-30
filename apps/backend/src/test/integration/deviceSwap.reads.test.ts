/**
 * A device swap mid-range: what each read joins from the two trackers.
 */

import { describe, expect, it } from 'vitest';
import { at, deviceSwapFixture, get, swap, window } from './deviceSwap.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.TELEMETRY_BACKEND = 'postgres';
process.env.CLICKHOUSE_MOCK = 'true';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('A device swap mid-range', () => {
  deviceSwapFixture();

  it('draws the track from each tracker on its own side of the swap', async () => {
    const { vehicleId } = swap;
    const body = await get<{ points: Array<{ lat: number }> }>(
      `/v1/vehicles/${vehicleId}/track?${window}&sampling=false`
    );
    expect(body.points.map((p) => p.lat)).toEqual([52, 52.1, 10, 10.1]);
  });

  it('charts the series from each tracker on its own side of the swap', async () => {
    const { vehicleId } = swap;
    const body = await get<{ series: Array<{ points: Array<{ avg: number }> }> }>(
      `/v1/vehicles/${vehicleId}/series?${window}&keys=speed`
    );
    expect(body.series[0].points.map((p) => p.avg)).toEqual([40, 41, 80, 81]);
  });

  it('lists the messages newest first across the swap', async () => {
    const { vehicleId } = swap;
    const body = await get<{ rows: Array<{ lat: number }> }>(
      `/v1/vehicles/${vehicleId}/messages?${window}`
    );
    expect(body.rows.map((row) => row.lat)).toEqual([10.1, 10, 52.1, 52]);

    const page = await get<{ rows: Array<{ lat: number }>; page: { nextCursor: string | null } }>(
      `/v1/vehicles/${vehicleId}/messages?${window}&limit=3`
    );
    expect(page.rows.map((row) => row.lat)).toEqual([10.1, 10, 52.1]);
    const rest = await get<{ rows: Array<{ lat: number }> }>(
      `/v1/vehicles/${vehicleId}/messages?${window}&limit=3&cursor=${page.page.nextCursor}`
    );
    expect(rest.rows.map((row) => row.lat)).toEqual([52]);
  });

  it('draws a trip that spans the swap from both trackers', async () => {
    const { tripId } = swap;
    const body = await get<{ track: Array<{ lat: number }> }>(`/v1/trips/${tripId}`);
    expect(body.track.map((p) => p.lat)).toEqual([52.1, 10, 10.1]);
  });

  it('adds up the day stats of both trackers, each over its own side of the swap', async () => {
    const { vehicleId } = swap;
    const day = at(-1, 12).toISOString().slice(0, 10);
    const body = await get<{
      data: Array<{ id: string; todayStats: { points: number; maxSpeed: number } }>;
    }>(`/v1/vehicles?date=${day}&limit=50`);
    const stats = body.data.find((row) => row.id === vehicleId)?.todayStats;
    // The old box's 09:00 point and the new box's two after the swap; the
    // 120 km/h the new box reported before it went in is not this van's.
    expect(stats).toMatchObject({ points: 3, maxSpeed: 81 });
  });

  it('charts the fuel level from both trackers on the swap day', async () => {
    const { vehicleId } = swap;
    const body = await get<{ rows: Array<{ bucket: string; avgFuelLevel: number | null }> }>(
      `/v1/fuel/timeseries?vehicleId=${vehicleId}&${window}&bucket=day`
    );
    const swapDay = at(-1, 0).toISOString().slice(0, 10);
    // 50 from the old box, 75 from the new one: the readings outside each
    // tracker's stretch (10) are left out.
    expect(body.rows.find((row) => row.bucket === swapDay)?.avgFuelLevel).toBe(62.5);
  });
});
