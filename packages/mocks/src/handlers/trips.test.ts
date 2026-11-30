import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { groups, vehicles } from '../data';
import { server } from '../node.js';

/**
 * The logbook answers the table's filters and order, not just the timeline's.
 *
 * A filter the demo drops answers the unfiltered question and looks like it
 * filtered — the one place where somebody decides whether the feature works.
 */
async function get<T>(path: string): Promise<T> {
  const response = await fetch(`http://demo.test/api${path}`);
  return (await response.json()) as T;
}

interface TripRow {
  id: string;
  vehicleId: string;
  driverId?: string;
  driver?: { id: string; name: string } | null;
  tripType: string;
  startTime: string;
  endTime: string;
  distance: number;
  duration: number;
  maxSpeed: number;
  avgSpeed: number;
  startAddress: string | null;
  endAddress: string | null;
  fuelUsed: number | null;
  notesCount?: number;
}

interface Page {
  data: TripRow[];
  nextCursor: string | null;
}

const groupWithVehicles = groups.find((group) =>
  vehicles.some((vehicle) => vehicle.groupId === group.id)
);
if (!groupWithVehicles) throw new Error('the demo fleet has no grouped vehicle');

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('demo trips list filters and order', () => {
  it('filters by group', async () => {
    const body = await get<Page>(`/v1/trips?groupId=${groupWithVehicles.id}&limit=100`);
    expect(body.data.length).toBeGreaterThan(0);
    for (const row of body.data) {
      expect(vehicles.find((v) => v.id === row.vehicleId)?.groupId).toBe(groupWithVehicles.id);
    }
  });

  it('filters by driver and by minimum distance', async () => {
    const all = await get<Page>('/v1/trips?limit=100');
    const driven = all.data.find((row) => row.driverId);
    expect(driven?.driverId).toBeTruthy();

    const byDriver = await get<Page>(`/v1/trips?driverId=${driven?.driverId}&limit=100`);
    expect(byDriver.data.length).toBeGreaterThan(0);
    expect(byDriver.data.every((row) => row.driverId === driven?.driverId)).toBe(true);

    const far = await get<Page>('/v1/trips?minDistance=10000&limit=100');
    expect(far.data.every((row) => row.distance >= 10000)).toBe(true);
  });

  it('orders by distance both ways', async () => {
    const desc = await get<Page>('/v1/trips?sort=distance&dir=desc&limit=100');
    const distances = desc.data.map((row) => row.distance);
    expect([...distances].sort((a, b) => b - a)).toEqual(distances);

    const asc = await get<Page>('/v1/trips?sort=distance&dir=asc&limit=100');
    const up = asc.data.map((row) => row.distance);
    expect([...up].sort((a, b) => a - b)).toEqual(up);
  });

  it('orders by end time, duration and top speed', async () => {
    for (const sort of ['endTime', 'duration', 'maxSpeed'] as const) {
      const body = await get<Page>(`/v1/trips?sort=${sort}&dir=asc&limit=100`);
      const values = body.data.map((row) => row[sort]);
      expect(values.length).toBeGreaterThan(0);
      expect([...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(values);
    }
  });

  it('refuses a sort the API dropped', async () => {
    for (const sort of ['vehicle', 'driver', 'tripType', 'from', 'to', 'fuelUsed', 'avgSpeed']) {
      const response = await fetch(`http://demo.test/api/v1/trips?sort=${sort}`);
      expect(response.status, sort).toBe(400);
    }
  });

  it('counts notes on the rows', async () => {
    const body = await get<Page>('/v1/trips?limit=5');
    for (const row of body.data) {
      expect(typeof row.notesCount).toBe('number');
    }
  });
});
