import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { vehicles } from '../data';
import { server } from '../node.js';
import { logbook } from '../timeline';
import { get, lastDays, type TripRow, type TripsSummary } from './demoApi';

/**
 * The trips logbook footer is `/v1/trips/summary` over the list's filters.
 * When the summary read only `vehicleId`, a driver filter listed 51 trips
 * above a footer that said 1178. Every filter the summary route takes
 * (backend routes/trips/export/summary.ts) must narrow it the way it narrows
 * the list.
 */

beforeAll(() => server.listen());
afterAll(() => server.close());

const driven = logbook.filter((t) => 'driverId' in t && t.driverId);
const driverId = String(driven[0] && 'driverId' in driven[0] ? driven[0].driverId : '');
const [first, second] = vehicles;
const groupId = vehicles.find((v) => v.groupId)?.groupId ?? '';
const week = lastDays(7);
const window = `from=${week.from}&to=${week.to}`;

const filters: Record<string, string> = {
  'no filter': '',
  driver: `driverId=${driverId}`,
  'two vehicles': `vehicleIds=${first.id},${second.id}`,
  'one vehicle': `vehicleId=${first.id}`,
  group: `groupId=${groupId}`,
  types: 'tripTypes=BUSINESS,COMMUTE',
  'min distance': 'minDistance=20',
  window,
  'driver in a window': `driverId=${driverId}&${window}`,
  'group, types and window': `groupId=${groupId}&tripTypes=BUSINESS,PERSONAL&${window}`,
};

describe('the trips summary totals the trips the list shows', () => {
  it.each(Object.entries(filters))('%s', async (_, query) => {
    const [list, summary] = await Promise.all([
      get<{ data: TripRow[]; nextCursor: string | null }>(`/v1/trips?${query}&limit=100000`),
      get<TripsSummary>(`/v1/trips/summary?${query}`),
    ]);
    expect(list.nextCursor).toBeNull();
    expect(list.data.length).toBeGreaterThan(0);
    const km = list.data.reduce((total, trip) => total + trip.distance, 0);
    const seconds = list.data.reduce((total, trip) => total + trip.duration, 0);
    expect({
      trips: summary.totalTrips,
      km: summary.totalDistance,
      seconds: summary.totalDuration,
    }).toEqual({ trips: list.data.length, km: Math.round(km), seconds });
  });

  it('narrows below the fleet for a driver', async () => {
    const [fleet, one] = await Promise.all([
      get<TripsSummary>('/v1/trips/summary'),
      get<TripsSummary>(`/v1/trips/summary?driverId=${driverId}`),
    ]);
    expect(one.totalTrips).toBeGreaterThan(0);
    expect(one.totalTrips).toBeLessThan(fleet.totalTrips);
  });
});

/**
 * A client may send a filter in both forms, say a saved view's vehicle and a
 * drill-down's vehicles. The API lets the list form win (backend
 * routes/trips/listWhere.ts and export/summary.ts); intersecting the two left
 * the demo empty where the API answered the drill-down.
 */
const bothForms: Record<string, [both: string, listOnly: string]> = {
  vehicles: [`vehicleId=${first.id}&vehicleIds=${second.id}`, `vehicleIds=${second.id}`],
  types: ['tripType=PERSONAL&tripTypes=BUSINESS,COMMUTE', 'tripTypes=BUSINESS,COMMUTE'],
};

describe('the list form of a filter wins over the single one', () => {
  it.each(Object.entries(bothForms))('%s in the list', async (_, [both, listOnly]) => {
    const ids = (query: string) =>
      get<{ data: TripRow[] }>(`/v1/trips?${query}&limit=100000`).then((page) =>
        page.data.map((trip) => trip.id)
      );
    const [sent, expected] = await Promise.all([ids(both), ids(listOnly)]);
    expect(expected.length).toBeGreaterThan(0);
    expect(sent).toEqual(expected);
  });

  it.each(Object.entries(bothForms))('%s in the summary', async (_, [both, listOnly]) => {
    const [sent, expected] = await Promise.all([
      get<TripsSummary>(`/v1/trips/summary?${both}`),
      get<TripsSummary>(`/v1/trips/summary?${listOnly}`),
    ]);
    expect(expected.totalTrips).toBeGreaterThan(0);
    expect(sent).toEqual(expected);
  });
});
