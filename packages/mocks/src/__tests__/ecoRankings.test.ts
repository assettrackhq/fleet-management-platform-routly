import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tripEco } from '../eco';
import { server } from '../node.js';
import { logbook } from '../timeline';
import { get, lastDays } from './demoApi';

/**
 * The Efficiency tab's two rankings, each row the mean of its own trips: a
 * driver's are the trips they drove, a vehicle's the trips it made — the way
 * `EcoRollupService` rolls trips up. When the logbook gave every vehicle the
 * same driver on every trip, the two lists were the same trips under two
 * names, and the drivers ranking repeated the vehicles ranking score for
 * score.
 */

const COMPONENTS = ['fuel', 'idling', 'harsh', 'speeding', 'rpm'] as const;

interface RankingRow {
  vehicleId?: string;
  driverId?: string | null;
  tripCount: number;
  avgEcoScore: number | null;
  components: Record<(typeof COMPONENTS)[number], number | null>;
}

const mean = (values: number[]) =>
  Math.round(values.reduce((a, b) => a + b, 0) / Math.max(1, values.length));

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('eco-driving rankings', () => {
  const window = lastDays(14);
  const query = `from=${window.from}&to=${window.to}`;

  async function rankings() {
    const [drivers, vehicles] = await Promise.all([
      get<{ drivers: RankingRow[] }>(`/v1/analytics/ecodriving/drivers?${query}`),
      get<{ vehicles: RankingRow[] }>(`/v1/analytics/ecodriving/vehicles?${query}`),
    ]);
    return { drivers: drivers.drivers, vehicles: vehicles.vehicles };
  }

  /** The logbook's rows for one subject in the window, as the trips screen filters them. */
  async function logbookFor(filter: string) {
    const list = await get<{ data: { id: string }[] }>(`/v1/trips?${filter}&${query}&limit=2000`);
    return list.data
      .map((row) => logbook.find((trip) => trip.id === row.id))
      .flatMap((t) => t ?? []);
  }

  function expectMeanOfOwnTrips(row: RankingRow, trips: typeof logbook) {
    const scored = trips.flatMap((trip) => tripEco(trip) ?? []);
    expect(row.tripCount).toBe(trips.length);
    expect(row.avgEcoScore).toBe(mean(scored.map((s) => s.score)));
    for (const key of COMPONENTS) {
      expect(row.components[key]).toBe(mean(scored.map((s) => s.components[key])));
    }
  }

  it("scores each vehicle by its own trips and counts the logbook's", async () => {
    const { vehicles } = await rankings();
    expect(vehicles.length).toBeGreaterThan(0);
    for (const row of vehicles) {
      expectMeanOfOwnTrips(row, await logbookFor(`vehicleId=${row.vehicleId}`));
    }
  });

  it('scores each driver by the trips they drove and counts the logbook rows', async () => {
    const { drivers } = await rankings();
    const named = drivers.filter((row) => row.driverId);
    expect(named.length).toBeGreaterThan(0);
    for (const row of named) {
      expectMeanOfOwnTrips(row, await logbookFor(`driverId=${row.driverId}`));
    }
  });

  it('ranks drivers apart from vehicles', async () => {
    const { drivers, vehicles } = await rankings();
    const scores = (row: RankingRow) =>
      [row.tripCount, row.avgEcoScore, ...COMPONENTS.map((key) => row.components[key])].join('/');
    const vehicleScores = new Set(vehicles.map(scores));
    const named = drivers.filter((row) => row.driverId);
    // A driver whose trip count and every score are some vehicle's is that
    // vehicle's trips under a person's name.
    const echoes = named.filter((row) => vehicleScores.has(scores(row)));
    expect(echoes.length).toBeLessThan(named.length / 4);
    // Drivers do share vehicles: some driver's trips span more than one of them.
    const vehiclesOf = new Map<string, Set<string>>();
    for (const trip of logbook) {
      if (!trip.driverId) continue;
      vehiclesOf.set(
        trip.driverId,
        (vehiclesOf.get(trip.driverId) ?? new Set()).add(trip.vehicleId)
      );
    }
    expect([...vehiclesOf.values()].some((set) => set.size > 1)).toBe(true);
  });

  // One driver on two vehicles at once: driverClashes.test.ts, at fixed times.
});
