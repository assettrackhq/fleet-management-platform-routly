import { tripFuelUsed, vehicles } from './data';
import { planDays, STREETS } from './dayPlan';
import { fixtureUuid } from './fixtureUuid';
import { crewing } from './rota';

/**
 * What each vehicle did, as `/v1/activities` and the logbook answer it.
 *
 * Each list answers per vehicle, as the API does — a filter the demo ignored
 * showed every vehicle page the first vehicle's history.
 */

// --- Activity timeline ------------------------------------------------------

const asIso = (ms: number) => new Date(ms).toISOString();

const plan = planDays();
const today = Math.max(...plan.map((day) => day.dayStart));
const driverOf = crewing(plan);

/** The trip of a day's spans that is under way at `at`. */
const tripHolding = (spans: (typeof plan)[number]['spans'], at: number) =>
  spans.find((s) => s.type === 'trip' && s.begin <= at && (s.end === null || at < s.end));

/**
 * The timeline: what each vehicle was doing, as intervals rather than points —
 * the days from `dayPlan`, in the shape `/v1/activities` answers with.
 *
 * The open ones (`end: null`) are what each vehicle is doing now, which is
 * what the vehicle page reads its "moving for 23 min" off. An open trip is not
 * in the logbook yet, which is true of the API too.
 */
export const activities = plan.flatMap(({ vehicleId, dayStart, spans }) => {
  const vehicle = vehicles.find((candidate) => candidate.id === vehicleId);
  const day = new Date(dayStart).toISOString().slice(0, 10);
  return spans.map((span, index) => {
    // A speeding minute is its trip's driver's, not a shift's that began mid-trip.
    const held = span.type === 'speeding' ? (tripHolding(spans, span.begin) ?? span) : span;
    const driver = driverOf(vehicleId, dayStart, dayStart === today, held.begin, held.end);
    return {
      id: fixtureUuid(`act_${vehicleId}_${day}_${index}`),
      vehicleId,
      driverId: driver?.id ?? null,
      type: span.type,
      begin: asIso(span.begin),
      end: span.end === null ? null : asIso(span.end),
      // The calculators' own counter names (`duration`, `distance`, `maxSpeed`).
      metrics:
        span.type === 'trip'
          ? { distance: span.distance ?? 0, maxSpeed: span.maxSpeed ?? 0 }
          : span.type === 'speeding'
            ? { maxSpeed: span.maxSpeed ?? 0, speedLimit: vehicle?.speedLimit ?? 90 }
            : {},
      partition: '',
      category: null,
      comment: null,
      tags: [],
      Driver: driver,
      Vehicle: vehicle
        ? { id: vehicle.id, name: vehicle.name, plateNumber: vehicle.plateNumber }
        : null,
    };
  });
});

/** Mostly work, with the odd commute and private run a real logbook has. */
const typeOf = (index: number) =>
  index % 9 === 4
    ? ('PERSONAL' as const)
    : index % 7 === 0
      ? ('COMMUTE' as const)
      : ('BUSINESS' as const);

/**
 * The logbook: every closed trip interval of the plan, newest first — the
 * same vehicle, times and distance as the timeline, so the day strip finds
 * each one's card and a day's rows add up to what its timeline drove.
 */
export const logbook = plan
  .flatMap(({ vehicleId, dayStart, spans }) => {
    const vehicle = vehicles.find((candidate) => candidate.id === vehicleId);
    if (!vehicle) return [];
    return spans
      .filter((span) => span.type === 'trip' && span.end !== null)
      .map((span, index) => {
        const end = span.end as number;
        const duration = Math.round((end - span.begin) / 1000);
        const distance = span.distance ?? 0;
        const id = fixtureUuid(`trip_${vehicleId}_${span.begin}`);
        const driver = driverOf(vehicleId, dayStart, dayStart === today, span.begin, span.end);
        return {
          id,
          vehicleId,
          vehicle: { id: vehicle.id, name: vehicle.name, plateNumber: vehicle.plateNumber },
          ...(driver ? { driverId: driver.id, driver } : {}),
          startTime: asIso(span.begin),
          endTime: asIso(end),
          distance,
          duration,
          maxSpeed: span.maxSpeed ?? 0,
          avgSpeed: duration > 0 ? Math.round(distance / (duration / 3600)) : 0,
          fuelUsed: tripFuelUsed(vehicleId, distance, id),
          startAddress: span.from ?? STREETS[0],
          endAddress: span.to ?? STREETS[1],
          tripType: typeOf(index),
          tags: [] as string[],
          expenseCount: 0,
          createdAt: asIso(end),
          updatedAt: asIso(end),
        };
      });
  })
  .sort((a, b) => b.startTime.localeCompare(a.startTime));

/**
 * Each vehicle's figures for today are its logbook's, not a draw of their own,
 * so the dashboard's "trips today" and the vehicle list count the rows the
 * logbook shows for today. Points and harsh events have no plan to come from.
 */
for (const vehicle of vehicles) {
  const stats = vehicle.todayStats;
  if (!stats) continue;
  const since = (at: string) => Date.parse(at) >= today;
  const rows = logbook.filter((t) => t.vehicleId === vehicle.id && since(t.startTime));
  const own = activities.filter((a) => a.vehicleId === vehicle.id && since(a.begin));
  const distance = Math.round(rows.reduce((sum, t) => sum + t.distance, 0) * 10) / 10;
  const hours = rows.reduce((sum, t) => sum + t.duration, 0) / 3600;
  const idleMs = own
    .filter((a) => a.type === 'idle' && a.end !== null)
    .reduce((sum, a) => sum + Date.parse(a.end ?? a.begin) - Date.parse(a.begin), 0);
  Object.assign(stats, {
    trips: rows.length,
    distance,
    maxSpeed: rows.length > 0 ? Math.max(...rows.map((t) => t.maxSpeed)) : 0,
    avgSpeed: hours > 0 ? Math.round(distance / hours) : 0,
    fuelUsed: Math.round(rows.reduce((sum, t) => sum + (t.fuelUsed ?? 0), 0) * 10) / 10,
    speedingCount: own.filter((a) => a.type === 'speeding').length,
    harshCount: rows.length > 0 ? stats.harshCount : 0,
    idleMinutes: Math.round(idleMs / 60_000),
  });
}

type DemoActivity = (typeof activities)[number];

export interface ActivityFilter {
  vehicleId?: string | null;
  driverId?: string | null;
  types?: string[];
  from?: string | null;
  to?: string | null;
  /** Only what is still going on: `end` is null. */
  active?: boolean;
}

/**
 * The API's filter: by vehicle, driver and type, and by overlap with the
 * window rather than containment — a trip that began before the window and
 * ended inside it is in it, and so is one still open.
 */
export function filterActivities(filter: ActivityFilter = {}): DemoActivity[] {
  const { vehicleId, driverId, types, from, to, active } = filter;
  return activities.filter(
    (activity) =>
      (!active || activity.end === null) &&
      (!vehicleId || activity.vehicleId === vehicleId) &&
      (!driverId || activity.driverId === driverId) &&
      (!types?.length || types.includes(activity.type)) &&
      (!to || activity.begin <= to) &&
      (!from || activity.end === null || activity.end >= from)
  );
}

/** Counts and durations per type, which is what the strip above the timeline reads. */
export function activitySummary(filter: ActivityFilter = {}) {
  const byType = new Map<
    string,
    { type: string; count: number; totalSeconds: number; open: number }
  >();
  // The summary answers over the same filter the list uses, or the two
  // disagree the moment somebody narrows the timeline to one type.
  for (const activity of filterActivities(filter)) {
    const row = byType.get(activity.type) ?? {
      type: activity.type,
      count: 0,
      totalSeconds: 0,
      open: 0,
    };
    row.count += 1;
    if (activity.end === null) {
      row.open += 1;
    } else {
      row.totalSeconds += Math.round(
        (Date.parse(activity.end) - Date.parse(activity.begin)) / 1000
      );
    }
    byType.set(activity.type, row);
  }
  const data = [...byType.values()];
  return { data, total: data.reduce((sum, row) => sum + row.count, 0) };
}
