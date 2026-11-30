import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { activities } from '../activity';
import { vehicles } from '../data';
import { server } from '../node.js';

/**
 * A window in which the vehicle did not move replays as a still marker: one
 * position, speed 0, and still more than one point — a valid track, not the
 * "single position" case and not a wander through streets it never drove.
 */
interface Track {
  points: Array<{ timestamp: string; lat: number; lon: number; speed: number }>;
}

async function track(vehicleId: string, from: string, to: string): Promise<Track> {
  const query = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const response = await fetch(`http://demo.test/api/v1/vehicles/${vehicleId}/track?${query}`);
  return (await response.json()) as Track;
}

function expectStill({ points }: Track, from: string, to: string) {
  expect(points.length).toBeGreaterThan(1);
  const [first] = points;
  for (const point of points) {
    expect(point).toMatchObject({ lat: first.lat, lon: first.lon, speed: 0 });
    expect(point.timestamp >= from && point.timestamp <= to).toBe(true);
  }
}

const closed = (type: string, vehicleIds?: Set<string>) =>
  activities.find(
    (row) =>
      row.type === type &&
      row.end !== null &&
      (!vehicleIds || vehicleIds.has(row.vehicleId)) &&
      Date.parse(row.end) - Date.parse(row.begin) > 5 * 60_000
  );

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('the demo track of a vehicle standing still', () => {
  it('holds an idling truck on its spot', async () => {
    const idle = closed('idle');
    expect(idle).toBeDefined();
    if (!idle?.end) return;
    expectStill(await track(idle.vehicleId, idle.begin, idle.end), idle.begin, idle.end);
  });

  it('holds a parked trailer on its spot', async () => {
    const trailers = new Set(vehicles.filter((v) => v.assetClass === 'UNPOWERED').map((v) => v.id));
    const parked = closed('parking', trailers);
    expect(parked).toBeDefined();
    if (!parked?.end) return;
    expectStill(await track(parked.vehicleId, parked.begin, parked.end), parked.begin, parked.end);
  });

  it('parks a vehicle where it stands before the planned week, outside any trip', async () => {
    const vehicle = vehicles[0];
    // Long before the plan and the seeded logbook alike.
    const from = '2025-01-01T08:00:00.000Z';
    const to = '2025-01-01T08:20:00.000Z';
    const answer = await track(vehicle.id, from, to);
    expectStill(answer, from, to);
    expect(answer.points[0].lat).toBeCloseTo(vehicle.lastPosition?.lat ?? 0, 4);
  });
});
