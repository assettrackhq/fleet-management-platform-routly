/** Asking the demo handlers the way the screens do, for the coherence suites. */

export interface TripRow {
  id: string;
  vehicleId: string;
  startTime: string;
  endTime: string;
  distance: number;
  duration: number;
}

export interface TripScore {
  violations: number;
  cost: number;
  score: number | null;
  level: string | null;
}

export interface ScoredRow extends TripRow {
  drivingScore: TripScore | null;
}

export interface TripDetail extends TripRow {
  track: { timestamp: string }[];
}

export interface Activity {
  type: string;
  begin: string;
  end: string | null;
  metrics: { distance?: number };
}

export interface TripsSummary {
  totalTrips: number;
  totalDistance: number;
  totalDuration: number;
}

export async function get<T>(path: string): Promise<T> {
  const response = await fetch(`http://demo.test/api${path}`);
  return (await response.json()) as T;
}

export async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`http://demo.test/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await response.json()) as T;
}

/** A local calendar day, as the day picker asks for it. */
export function dayWindow(daysBack: number) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - daysBack);
  const next = new Date(start);
  next.setDate(next.getDate() + 1);
  return { from: start.toISOString(), to: new Date(next.getTime() - 1).toISOString() };
}

/** The last `days` calendar days up to now, as a period picker's "last N days" asks. */
export function lastDays(days: number) {
  return { from: dayWindow(days - 1).from, to: new Date().toISOString() };
}

export const round1 = (value: number) => Math.round(value * 10) / 10;
