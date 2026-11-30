import { seriesBucketSeconds as chooseBucket } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { vehicleSeriesResponses } from '../responses.js';
import { buildApp, VEHICLE, withoutAdminBypass } from './app.js';

/** Sensor series: which store column or map key a key reads, and how wide a bucket is. */

const HOUR = 3_600_000;
const url = (query: string) => `/v1/vehicles/${VEHICLE}/series?${query}`;
const WEEK = 'from=2026-09-28T00:00:00.000Z&to=2026-10-05T00:00:00.000Z';

describe('seriesBucketSeconds', () => {
  it('keeps any window to about five hundred points', () => {
    for (const windowMs of [HOUR, 24 * HOUR, 7 * 24 * HOUR, 31 * 24 * HOUR]) {
      expect(windowMs / 1000 / chooseBucket(windowMs)).toBeLessThanOrEqual(500);
    }
  });

  it('widens a bucket asked for too narrow, and keeps a wider one', () => {
    expect(chooseBucket(7 * 24 * HOUR, 10)).toBe(1800);
    expect(chooseBucket(24 * HOUR, 3600)).toBe(3600);
  });
});

describe('GET /v1/vehicles/:id/series', () => {
  it('reads a channel from its column and anything else from the sensor map', async () => {
    const { app, seriesCalls } = buildApp({
      role: 'MANAGER',
      buckets: [
        {
          timestamp: '2026-09-28T00:00:00.000Z',
          values: { fuelLevel: { avg: 210, min: 208, max: 212 } },
        },
      ],
    });
    const res = await app.inject({ url: url(`keys=fuelLevel,can.engine.rpm&${WEEK}`) });
    const body = res.json();

    expect(res.statusCode).toBe(200);
    expect(vehicleSeriesResponses.check[200].safeParse(body).success).toBe(true);
    expect(seriesCalls[0].sources).toEqual([
      { key: 'fuelLevel', column: 'fuel_level' },
      { key: 'can.engine.rpm', sensor: 'can.engine.rpm' },
    ]);
    expect(body.bucketSeconds).toBe(1800);
    expect(body.series[0]).toMatchObject({ key: 'fuelLevel', source: 'channel', unit: 'L' });
    expect(body.series[0].points).toHaveLength(1);
    expect(body.series[1]).toMatchObject({ key: 'can.engine.rpm', source: 'param', points: [] });
  });

  it('asks the store for no ignition on a trailer', async () => {
    const { app, seriesCalls } = buildApp({ role: 'USER', assetClass: 'UNPOWERED' });
    const body = (await app.inject({ url: url(`keys=ignition,speed&${WEEK}`) })).json();

    expect(seriesCalls[0].sources.map((s) => s.key)).toEqual(['speed']);
    expect(body.series[0]).toMatchObject({ key: 'ignition', points: [] });
  });

  it('keeps raw parameters from a USER and leaves the channels open', async () => {
    const restore = withoutAdminBypass();
    try {
      const user = buildApp({ role: 'USER' }).app;
      const refused = await user.inject({ url: url(`keys=speed,can.engine.rpm&${WEEK}`) });
      expect(refused.statusCode).toBe(403);

      const channels = await user.inject({ url: url(`keys=speed,fuelLevel&${WEEK}`) });
      expect(channels.statusCode).toBe(200);

      const manager = buildApp({ role: 'MANAGER' }).app;
      const allowed = await manager.inject({ url: url(`keys=can.engine.rpm&${WEEK}`) });
      expect(allowed.statusCode).toBe(200);
    } finally {
      restore();
    }
  });

  it('asks the store for nothing when the window ends before the allocation', async () => {
    const { app, seriesCalls } = buildApp({
      role: 'MANAGER',
      allocatedAt: new Date('2026-10-05T00:00:00.000Z'),
    });
    const res = await app.inject({ url: url(`keys=speed&${WEEK}`) });

    expect(res.statusCode).toBe(200);
    expect(seriesCalls).toEqual([]);
    expect(res.json().series[0].points).toEqual([]);
  });

  it('refuses a window longer than a month', async () => {
    const { app } = buildApp({ role: 'USER' });
    const res = await app.inject({
      url: url('keys=speed&from=2026-08-01T00:00:00.000Z&to=2026-09-02T00:00:00.000Z'),
    });

    expect(res.statusCode).toBe(400);
  });
});
