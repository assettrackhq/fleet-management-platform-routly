import { get, post, round1, type TripRow } from './demoApi';

/**
 * What each period rollup says was driven, read through the handlers the fuel,
 * eco-driving, driving-score and report screens call.
 */

export interface Period {
  from: string;
  to: string;
}

const sum = <T>(rows: T[], pick: (row: T) => number) =>
  round1(rows.reduce((total, row) => total + pick(row), 0));

/** The logbook's kilometres, seconds and trip count for one vehicle. */
export async function logbookOf(vehicleId: string, { from, to }: Period) {
  const list = await get<{ data: TripRow[] }>(
    `/v1/trips?vehicleId=${vehicleId}&from=${from}&to=${to}&limit=1000`
  );
  return {
    km: sum(list.data, (trip) => trip.distance),
    seconds: list.data.reduce((total, trip) => total + trip.duration, 0),
    trips: list.data.length,
  };
}

interface EcoEntry {
  vehicleId?: string;
  tripCount: number;
  totals: { distanceKm: number; durationSec: number };
}

interface DrivingRow {
  id: string;
  trips: number;
  distanceKm: number;
  durationSec: number;
}

/** Each rollup's kilometres for one vehicle, by the rollup's name. */
export async function vehicleRollups(vehicleId: string, { from, to }: Period) {
  const window = `from=${from}&to=${to}`;
  const [fuel, series, eco, driving, daily, report] = await Promise.all([
    get<{ rows: { distance: number }[] }>(`/v1/fuel/overview?vehicleId=${vehicleId}&${window}`),
    get<{ rows: { distance: number }[] }>(`/v1/fuel/timeseries?vehicleId=${vehicleId}&${window}`),
    get<{ vehicles: EcoEntry[] }>(
      `/v1/analytics/ecodriving/vehicles?vehicleId=${vehicleId}&${window}`
    ),
    get<{ rows: DrivingRow[] }>(
      `/v1/analytics/driving/summary?by=vehicle&vehicleIds=${vehicleId}&${window}`
    ),
    get<{ days: { distanceKm: number }[] }>(
      `/v1/analytics/driving/daily?vehicleIds=${vehicleId}&${window}`
    ),
    post<{ rows: { id: string; totalDistance: number }[] }>('/v1/reports/generate', {
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      columns: ['totalDistance', 'tripCount'],
      from,
      to,
    }),
  ]);
  const ecoRow = eco.vehicles.find((row) => row.vehicleId === vehicleId);
  const drivingRow = driving.rows.find((row) => row.id === vehicleId);
  return {
    km: {
      'fuel overview': sum(fuel.rows, (row) => row.distance),
      'fuel timeseries': sum(series.rows, (row) => row.distance),
      'eco vehicles': ecoRow?.totals.distanceKm ?? 0,
      'driving summary': round1(drivingRow?.distanceKm ?? 0),
      'driving daily': sum(daily.days, (day) => day.distanceKm),
      'objects report': report.rows.find((row) => row.id === vehicleId)?.totalDistance ?? 0,
    },
    seconds: {
      'eco vehicles': ecoRow?.totals.durationSec ?? 0,
      'driving summary': drivingRow?.durationSec ?? 0,
    },
    trips: { 'eco vehicles': ecoRow?.tripCount ?? 0, 'driving summary': drivingRow?.trips ?? 0 },
  };
}

/** Each rollup's fleet-wide kilometres. */
export async function fleetRollups({ from, to }: Period) {
  const window = `from=${from}&to=${to}`;
  const [fuel, byDate, eco, driving] = await Promise.all([
    get<{ totals: { distance: number } }>(`/v1/fuel/overview?${window}`),
    get<{ rows: { distance: number }[] }>(`/v1/fuel/overview?groupBy=date&${window}`),
    get<{ fleet: EcoEntry }>(`/v1/analytics/ecodriving/fleet?${window}`),
    get<{ fleet: { distanceKm: number } }>(`/v1/analytics/driving/summary?by=fleet&${window}`),
  ]);
  return {
    powered: {
      'fuel totals': fuel.totals.distance,
      'fuel by date': sum(byDate.rows, (row) => row.distance),
      'eco fleet': eco.fleet.totals.distanceKm,
    },
    // A trailer is scored for speeding, so the driving fleet counts its kilometres too.
    all: { 'driving fleet': round1(driving.fleet.distanceKm) },
  };
}
