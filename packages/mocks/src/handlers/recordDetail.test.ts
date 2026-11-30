import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../node.js';

/**
 * The record pages a replay opens on: an activity, an event or a fuel event
 * by id, the violation a Driving row names, and the track around each one.
 */
async function get(path: string) {
  const response = await fetch(`http://demo.test/api${path}`);
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

interface Row {
  id: string;
  vehicleId?: string;
  vehicle?: { id: string };
  timestamp?: string;
  dateTime?: string;
  tripId?: string | null;
  activityId?: string;
}

const rows = async (path: string, key: 'data' | 'rows' = 'data') =>
  (await get(path)).body[key] as Row[];

// The datasets are built by the first request; under load that build alone can
// pass the default five seconds, so it is paid here and not by the first test.
beforeAll(async () => {
  server.listen();
  await get('/v1/activities?limit=1');
}, 60_000);
afterAll(() => server.close());

describe('record detail handlers', () => {
  it('answers an activity from the list by its id', async () => {
    const [first] = await rows('/v1/activities?limit=1');
    const { status, body } = await get(`/v1/activities/${first.id}`);
    expect(status).toBe(200);
    expect(body.id).toBe(first.id);
  });

  it('answers a fuel fill as an event, with its vehicle and moment', async () => {
    const [fill] = await rows('/v1/fuel/events?limit=1');
    const { status, body } = await get(`/v1/events/${fill.id}`);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      id: fill.id,
      vehicleId: fill.vehicleId,
      timestamp: fill.timestamp,
    });
  });

  it('leaves the named event routes to their own handlers', async () => {
    expect((await get('/v1/events/summary')).status).toBe(200);
    expect((await get('/v1/events/missing')).status).toBe(404);
  });

  it('opens every violation: in its trip, or as its own activity', async () => {
    const now = new Date();
    const from = new Date(now.getTime() - 14 * 86_400_000).toISOString();
    const feed = await rows(
      `/v1/analytics/driving/violations?from=${from}&to=${now.toISOString()}&limit=50`,
      'rows'
    );
    expect(feed.length).toBeGreaterThan(0);
    for (const violation of feed.filter((row) => !row.tripId)) {
      expect((await get(`/v1/activities/${violation.activityId}`)).status).toBe(200);
    }
  });

  it('keeps a short track inside the window it was asked for', async () => {
    const [first] = await rows('/v1/fuel/events?limit=1');
    const at = Date.parse(first.timestamp as string);
    const from = new Date(at - 600_000).toISOString();
    const to = new Date(at + 600_000).toISOString();
    const { body } = await get(`/v1/vehicles/${first.vehicleId}/track?from=${from}&to=${to}`);
    const points = body.points as Array<{ timestamp: string }>;
    expect(points.length).toBeGreaterThan(1);
    for (const point of points) {
      expect(point.timestamp >= from && point.timestamp <= to).toBe(true);
    }
  });
});
