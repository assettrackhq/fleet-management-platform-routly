import './frozenNow';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { vehicles } from '../data';
import { PROBLEM_VEHICLE_ID } from '../drivingProfile';
import { server } from '../node.js';
import { dayWindow, get, lastDays, post, type ScoredRow } from './demoApi';

/**
 * Driving violations and the objects report's event counts come from the same
 * trips as everything else: a violation happens while its vehicle drives, a
 * trip's score is its own violations, and a report counts those violations
 * rather than drawing numbers of its own on every request.
 */

/** Further back than the demo has trips, so nothing older slips through. */
const DAYS = 21;

/** A few thousand requests through the handlers: well past the default five seconds. */
const SLOW = 60_000;

interface Violation {
  id: string;
  dateTime: string;
  vehicle: { id: string };
  criterion: { slug: string };
  tripId: string | null;
}

type ReportRow = Record<string, number | string | null>;

const violationsOf = async (vehicleId: string, from: string, to: string) =>
  (
    await get<{ rows: Violation[] }>(
      `/v1/analytics/driving/violations?vehicleIds=${vehicleId}&from=${from}&to=${to}&limit=500`
    )
  ).rows;

const objectsReport = (from: string, to: string) =>
  post<{ rows: ReportRow[] }>('/v1/reports/generate', {
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    from,
    to,
  });

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('demo violations and report events follow the trips', () => {
  it(
    'places every violation inside a trip of its vehicle, and scores each trip from them',
    async () => {
      const { from } = dayWindow(DAYS - 1);
      const to = new Date().toISOString();
      const wrong: string[] = [];
      let listed = 0;
      for (const vehicle of vehicles) {
        const [trips, feed] = await Promise.all([
          get<{ data: ScoredRow[] }>(
            `/v1/trips?vehicleId=${vehicle.id}&from=${from}&limit=1000&withDrivingScore=true`
          ),
          violationsOf(vehicle.id, from, to),
        ]);
        listed += feed.length;
        for (const v of feed) {
          const trip = trips.data.find((t) => t.startTime <= v.dateTime && v.dateTime <= t.endTime);
          if (!trip) wrong.push(`${v.id} at ${v.dateTime}: in no trip of ${vehicle.name}`);
          else if (v.tripId !== trip.id) wrong.push(`${v.id}: tripId ${v.tripId}, in ${trip.id}`);
        }
        for (const trip of trips.data) {
          const [score, inWindow] = await Promise.all([
            get<{ violations: number }>(`/v1/trips/${trip.id}/driving-score`),
            violationsOf(vehicle.id, trip.startTime, trip.endTime),
          ]);
          if (score.violations !== inWindow.length) {
            wrong.push(`${trip.id}: score ${score.violations}, listed ${inWindow.length}`);
          }
        }
      }
      expect(wrong.slice(0, 10)).toEqual([]);
      expect(listed).toBeGreaterThan(0);
    },
    SLOW
  );

  it('answers two identical objects-report requests with identical rows', async () => {
    const { from, to } = lastDays(7);
    const [first, second] = [await objectsReport(from, to), await objectsReport(from, to)];
    expect(first.rows.length).toBeGreaterThan(0);
    expect(second.rows).toEqual(first.rows);
  });

  it("counts each vehicle's violations in the objects report", async () => {
    const { from, to } = lastDays(7);
    const report = await objectsReport(from, to);
    const wrong: string[] = [];
    const columns = {
      speeding: 'speedingCount',
      'harsh-acceleration': 'harshAccelerationCount',
      'harsh-braking': 'harshBrakingCount',
      'harsh-cornering': 'harshCorneringCount',
    } as const;
    for (const vehicle of vehicles) {
      const row = report.rows.find((r) => r.id === vehicle.id);
      const feed = await violationsOf(vehicle.id, from, to);
      for (const [slug, column] of Object.entries(columns)) {
        const counted = feed.filter((v) => v.criterion.slug === slug).length;
        if (row?.[column] !== counted) {
          wrong.push(`${vehicle.name} ${slug}: feed ${counted}, report ${row?.[column]}`);
        }
      }
    }
    expect(wrong.slice(0, 10)).toEqual([]);
  });

  it('gives trailers no engine, fuel or idle figures in the objects report', async () => {
    const { from, to } = lastDays(14);
    const report = await objectsReport(from, to);
    const towed = vehicles.filter((v) => v.assetClass === 'UNPOWERED');
    expect(towed.length).toBeGreaterThan(0);
    for (const vehicle of towed) {
      const row = report.rows.find((r) => r.id === vehicle.id);
      expect(row, vehicle.name).toMatchObject({
        ecoScore: null,
        idleCount: null,
        totalIdleDuration: null,
        fuelFillCount: null,
        fuelDrainCount: null,
      });
    }
  });

  /**
   * A leaderboard where everyone scores 90 teaches nothing: the week spreads
   * from poor to excellent, and the fleet's problem child ranks last. Trailers
   * are scored for speeding like the trucks towing them, so none sits on top
   * at a perfect 100 for want of anything to score.
   */
  it('spreads the 7-day driving scores and ranks the problem vehicle last', async () => {
    const { from, to } = lastDays(7);
    const summary = await get<{ rows: { id: string; score: number | null }[] }>(
      `/v1/analytics/driving/summary?by=vehicle&from=${from}&to=${to}`
    );
    const scored = summary.rows.filter((r) => r.score !== null);
    const scores = scored.map((r) => r.score as number);
    expect(Math.max(...scores) - Math.min(...scores)).toBeGreaterThanOrEqual(25);
    const worst = scored.reduce((low, r) =>
      (r.score as number) < (low.score as number) ? r : low
    );
    expect(worst.id).toBe(PROBLEM_VEHICLE_ID);
    const towed = vehicles.filter((v) => v.assetClass === 'UNPOWERED');
    for (const trailer of towed) {
      const row = summary.rows.find((r) => r.id === trailer.id);
      expect(row?.score, trailer.name).not.toBeNull();
      expect(row?.score, trailer.name).toBeLessThan(100);
    }
  });

  it('gives trailers speeding violations only', async () => {
    const { from } = dayWindow(DAYS - 1);
    const to = new Date().toISOString();
    let speeding = 0;
    for (const trailer of vehicles.filter((v) => v.assetClass === 'UNPOWERED')) {
      const feed = await violationsOf(trailer.id, from, to);
      expect(feed.filter((v) => v.criterion.slug !== 'speeding')).toEqual([]);
      speeding += feed.length;
    }
    expect(speeding).toBeGreaterThan(0);
  });
});
