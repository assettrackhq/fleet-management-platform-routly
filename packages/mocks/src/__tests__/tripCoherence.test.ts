import './frozenNow';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { vehicles } from '../data';
import { server } from '../node.js';
import {
  type Activity,
  dayWindow,
  get,
  lastDays,
  round1,
  type ScoredRow,
  type TripDetail,
  type TripRow,
  type TripScore,
  type TripsSummary,
} from './demoApi';
import { fleetRollups, logbookOf, vehicleRollups } from './rollups';

/**
 * One trip, the same everywhere the demo shows it: the logbook row, the trip
 * page, its replay, the unit panel's day timeline and the day's summary.
 *
 * Asked through the handlers, the way the screens ask, for every vehicle and
 * every day the demo serves: a trip that reads 171 km on its page and sits in a
 * 55.9 km day is the kind of thing a customer notices at once.
 */

/** Further back than the demo has trips, so a day the timeline lacks still shows up. */
const DAYS = 21;

/** A few thousand requests through the handlers: well past the default five seconds. */
const SLOW = 60_000;

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('demo trips are one source of truth', () => {
  it(
    "sums each day's trips into its summary and its timeline",
    async () => {
      const wrong: string[] = [];
      for (const vehicle of vehicles) {
        for (let back = 0; back < DAYS; back++) {
          const { from, to } = dayWindow(back);
          const query = `vehicleId=${vehicle.id}&from=${from}&to=${to}`;
          const [list, summary, timeline] = await Promise.all([
            get<{ data: TripRow[] }>(`/v1/trips?${query}&limit=500`),
            get<TripsSummary>(`/v1/trips/summary?${query}`),
            get<{ data: Activity[] }>(`/v1/activities?${query}&types=trip&limit=500`),
          ]);
          // The day's own trips: a closed trip interval that began inside the day.
          const intervals = timeline.data.filter(
            (row) => row.type === 'trip' && row.end !== null && row.begin >= from
          );
          const rawKm = list.data.reduce((total, trip) => total + trip.distance, 0);
          const km = round1(rawKm);
          const seconds = list.data.reduce((total, trip) => total + trip.duration, 0);
          const day = `${vehicle.name} -${back}d`;
          if (
            summary.totalTrips !== list.data.length ||
            summary.totalDistance !== Math.round(rawKm)
          ) {
            wrong.push(
              `${day}: list ${km} km/${list.data.length}, summary ${summary.totalDistance}`
            );
          }
          if (summary.totalDuration !== seconds) {
            wrong.push(`${day}: list ${seconds} s, summary ${summary.totalDuration} s`);
          }
          const timelineKm = round1(
            intervals.reduce((total, row) => total + (row.metrics.distance ?? 0), 0)
          );
          if (intervals.length !== list.data.length || timelineKm !== km) {
            wrong.push(`${day}: list ${km} km/${list.data.length}, timeline ${timelineKm} km`);
          }
        }
      }
      expect(wrong.slice(0, 10)).toEqual([]);
    },
    SLOW
  );

  it(
    "matches each trip's page, replay and score to its logbook row",
    async () => {
      const { from } = dayWindow(DAYS - 1);
      const wrong: string[] = [];
      let scored = 0;
      for (const vehicle of vehicles) {
        const list = await get<{ data: ScoredRow[] }>(
          `/v1/trips?vehicleId=${vehicle.id}&from=${from}&limit=1000&withDrivingScore=true`
        );
        for (const row of list.data) {
          const [detail, score] = await Promise.all([
            get<TripDetail>(`/v1/trips/${row.id}`),
            get<TripScore & { distanceKm: number; durationSec: number }>(
              `/v1/trips/${row.id}/driving-score`
            ),
          ]);
          const fields = ['vehicleId', 'startTime', 'endTime', 'distance', 'duration'] as const;
          for (const field of fields) {
            if (detail[field] !== row[field]) {
              wrong.push(`${row.id} ${field}: row ${row[field]}, page ${detail[field]}`);
            }
          }
          if (score.distanceKm !== row.distance || score.durationSec !== row.duration) {
            wrong.push(`${row.id}: row ${row.distance} km, score ${score.distanceKm} km`);
          }
          const { violations, cost, level } = score;
          const listed = JSON.stringify(row.drivingScore);
          const asked = JSON.stringify({ violations, cost, score: score.score, level });
          if (listed !== asked) wrong.push(`${row.id}: list score ${listed}, endpoint ${asked}`);
          if (typeof row.drivingScore?.score === 'number') scored += 1;
          const first = detail.track[0]?.timestamp;
          const last = detail.track.at(-1)?.timestamp;
          if (first !== row.startTime || last !== row.endTime) {
            wrong.push(`${row.id}: ${row.startTime}–${row.endTime}, replay ${first}–${last}`);
          }
        }
      }
      expect(wrong.slice(0, 10)).toEqual([]);
      // The unit panel's day Score averages these: all null would show a dash.
      expect(scored).toBeGreaterThan(0);
    },
    SLOW
  );

  it('lists no driving score unless asked, as the API does', async () => {
    const list = await get<{ data: object[] }>('/v1/trips?limit=5');
    expect(list.data.length).toBeGreaterThan(0);
    for (const row of list.data) expect(row).not.toHaveProperty('drivingScore');
  });

  it("counts today's trips on the dashboard as the logbook does", async () => {
    const { from } = dayWindow(0);
    const [summary, fleet] = await Promise.all([
      get<TripsSummary>(`/v1/trips/summary?from=${from}&to=${new Date().toISOString()}`),
      get<{ dailyStats: { trips: number; distance: number } }>('/v1/vehicles/summary'),
    ]);
    expect(fleet.dailyStats.trips).toBe(summary.totalTrips);
    // Each rounds its own sum to whole kilometres: per vehicle, or over trips.
    expect(Math.abs(fleet.dailyStats.distance - summary.totalDistance)).toBeLessThanOrEqual(1);
  });

  /**
   * A period's fuel, eco and driving figures are sums of that period's trips:
   * a vehicle that drove 412 km on the logbook this week did not drive 1,380 on
   * the fuel screen. The fleet is the sum of its vehicles.
   */
  it(
    'sums the logbook into every period rollup, per vehicle and for the fleet',
    async () => {
      const wrong: string[] = [];
      for (const [label, period] of [
        ['today', lastDays(1)],
        ['7 days', lastDays(7)],
        ['14 days', lastDays(14)],
      ] as const) {
        let poweredKm = 0;
        let allKm = 0;
        for (const vehicle of vehicles) {
          const logged = await logbookOf(vehicle.id, period);
          allKm += logged.km;
          if (vehicle.assetClass === 'UNPOWERED') continue;
          poweredKm += logged.km;
          const rollups = await vehicleRollups(vehicle.id, period);
          const at = `${vehicle.name} ${label}`;
          for (const [name, km] of Object.entries(rollups.km)) {
            if (km !== logged.km) wrong.push(`${at}: logbook ${logged.km} km, ${name} ${km}`);
          }
          for (const [name, seconds] of Object.entries(rollups.seconds)) {
            if (seconds !== logged.seconds) {
              wrong.push(`${at}: logbook ${logged.seconds} s, ${name} ${seconds}`);
            }
          }
          for (const [name, trips] of Object.entries(rollups.trips)) {
            if (trips !== logged.trips)
              wrong.push(`${at}: ${logged.trips} trips, ${name} ${trips}`);
          }
        }
        const fleet = await fleetRollups(period);
        for (const [rollups, km] of [
          [fleet.powered, round1(poweredKm)],
          [fleet.all, round1(allKm)],
        ] as const) {
          for (const [name, total] of Object.entries(rollups)) {
            if (total !== km) wrong.push(`fleet ${label}: vehicles ${km} km, ${name} ${total}`);
          }
        }
      }
      expect(wrong.slice(0, 12)).toEqual([]);
    },
    SLOW
  );
});
