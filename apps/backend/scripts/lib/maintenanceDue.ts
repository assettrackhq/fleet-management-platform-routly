import type { MaintenanceStatus } from '@prisma/client';

/**
 * Where a service plan stands against its interval.
 *
 * Pure arithmetic over three clocks — distance, engine time and the calendar —
 * kept apart from every query so it can be tested without a database, and so
 * the answer is the same whether it is computed for a screen, for the reminder
 * tick, or for a report.
 *
 * Everything here is in the units the rest of the backend uses: metres,
 * seconds, and milliseconds since the epoch. Kilometres and hours happen at the
 * HTTP boundary, once.
 */

/** A plan's intervals and the readings its current one started from. */
export interface PlanSchedule {
  intervalMeters: number | null;
  intervalSeconds: number | null;
  intervalDays: number | null;
  leadMeters: number | null;
  leadSeconds: number | null;
  leadDays: number | null;
  lastServiceAt: Date | null;
  lastServiceMeters: number | null;
  lastServiceSeconds: number | null;
  /** Calendar origin when no service is on record. */
  createdAt: Date;
}

/** What the vehicle reads now. */
export interface VehicleReadings {
  odometerMeters: number;
  engineSeconds: number;
  now: Date;
  /** A missing accumulator row is not a zero reading. */
  hasOdometer?: boolean;
  hasEngineSeconds?: boolean;
}

type MaintenanceBasis = 'DISTANCE' | 'ENGINE_HOURS' | 'TIME';

export interface DueLeg {
  basis: MaintenanceBasis;
  /** The reading this becomes due at, in the leg's own unit. */
  dueAt: number;
  /** What is left to run. Negative is how far past due it already is. */
  remaining: number;
  status: MaintenanceStatus;
  /**
   * Elapsed share of the interval (0..1+): 0 at the origin, 1 at due, past 1
   * when overdue. Never negative — a recalibrated counter reading behind the
   * origin is flagged, not drawn backwards.
   */
  progress: number;
  /** False when the vehicle has no reading on this axis. */
  hasReading: boolean;
  /** True when the counter reads behind the origin (recalibration). */
  readingBehindOrigin: boolean;
  /**
   * False while the plan has no origin on this axis — written before the
   * vehicle ever reported one. Such a leg does not vote either: counting it
   * from zero would make the first reading of 90,000 km 80,000 overdue.
   */
  hasOrigin: boolean;
}

export interface PlanStanding {
  status: MaintenanceStatus;
  legs: DueLeg[];
  /**
   * The leg the status came from — what a screen puts in the sentence. Null on
   * a plan with no interval set, which can never come due.
   */
  leading: DueLeg | null;
}

const DAY_MS = 86_400_000;

/**
 * How much of an interval is left before the warning starts, when nobody said.
 *
 * A tenth: far enough ahead to book the garage on a 15,000 km oil change
 * (1,500 km), short enough that a weekly inspection does not spend most of its
 * life yellow.
 */
const DEFAULT_LEAD_FRACTION = 0.1;

function lead(explicit: number | null, interval: number): number {
  if (explicit !== null && explicit > 0) return explicit;
  return interval * DEFAULT_LEAD_FRACTION;
}

function statusOf(remaining: number, leadAmount: number): MaintenanceStatus {
  if (remaining <= 0) return 'OVERDUE';
  if (remaining <= leadAmount) return 'DUE_SOON';
  return 'OK';
}

const RANK: Record<MaintenanceStatus, number> = { OK: 0, DUE_SOON: 1, OVERDUE: 2 };

/**
 * A leg's remaining time as a fraction of its interval, for comparing legs that
 * are measured in different things. Two legs both DUE_SOON, one 50 km out and
 * one 50 days out, are not equally urgent and the fraction says which is.
 */
function urgency(leg: DueLeg, interval: number): number {
  return interval > 0 ? leg.remaining / interval : Number.POSITIVE_INFINITY;
}

export function standingOf(plan: PlanSchedule, readings: VehicleReadings): PlanStanding {
  const legs: DueLeg[] = [];
  const scale: number[] = [];

  const addLeg = (
    basis: MaintenanceBasis,
    interval: number,
    origin: number | null,
    now: number,
    leadRaw: number | null,
    hasReading: boolean
  ) => {
    // No origin yet reads as an interval starting at the current reading —
    // what the snapshot will say once it is taken — so the leg shows a full
    // interval to go rather than a debt from zero, and stays out of the vote.
    const from = origin ?? now;
    const dueAt = from + interval;
    const remaining = dueAt - now;
    const leadAmount = lead(leadRaw, interval);
    legs.push({
      basis,
      dueAt,
      remaining,
      status: statusOf(remaining, leadAmount),
      progress: Math.max(0, (interval - remaining) / interval),
      hasReading,
      readingBehindOrigin: remaining > interval,
      hasOrigin: origin !== null,
    });
    scale.push(interval);
  };

  if (plan.intervalMeters && plan.intervalMeters > 0) {
    // The origin is the snapshot taken at creation, never zero — a
    // 10,000 km interval added to a truck already at 90,000 km is due at
    // 100,000, which is what the operator means. Null is "no snapshot yet"
    // (the vehicle had no odometer when the plan was written), not zero.
    addLeg(
      'DISTANCE',
      plan.intervalMeters,
      plan.lastServiceMeters,
      readings.odometerMeters,
      plan.leadMeters,
      readings.hasOdometer ?? true
    );
  }

  if (plan.intervalSeconds && plan.intervalSeconds > 0) {
    addLeg(
      'ENGINE_HOURS',
      plan.intervalSeconds,
      plan.lastServiceSeconds,
      readings.engineSeconds,
      plan.leadSeconds,
      readings.hasEngineSeconds ?? true
    );
  }

  if (plan.intervalDays && plan.intervalDays > 0) {
    // With no service on record the calendar starts at creation, so a
    // calendar plan comes due intervalDays after it was written — never
    // instantly, never never.
    const from = (plan.lastServiceAt ?? plan.createdAt).getTime();
    const leadMs = plan.leadDays === null ? null : plan.leadDays * DAY_MS;
    addLeg('TIME', plan.intervalDays * DAY_MS, from, readings.now.getTime(), leadMs, true);
  }

  if (legs.length === 0) return { status: 'OK', legs: [], leading: null };

  // Legs without a reading or without an origin do not vote: the status is
  // the worst of the legs that measured something from somewhere, and the
  // others ride along for the UI's "no odometer data" warning.
  const voting = legs
    .map((leg, index) => ({ leg, index }))
    .filter(({ leg }) => leg.hasReading && leg.hasOrigin);
  const pool = voting.length > 0 ? voting : [];

  let leadingIndex = pool.length > 0 ? pool[0].index : -1;
  for (const { leg, index } of pool.slice(1)) {
    const current = legs[leadingIndex];
    const better =
      RANK[leg.status] > RANK[current.status] ||
      (RANK[leg.status] === RANK[current.status] &&
        urgency(leg, scale[index]) < urgency(current, scale[leadingIndex]));
    if (better) leadingIndex = index;
  }

  if (leadingIndex === -1) return { status: 'OK', legs, leading: null };
  return { status: legs[leadingIndex].status, legs, leading: legs[leadingIndex] };
}
