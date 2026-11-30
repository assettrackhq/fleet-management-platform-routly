import type { MaintenanceStatus } from '@prisma/client';
import { type PlanSchedule, standingOf } from './maintenanceDue.js';

/**
 * What `maintenance-backfill-origin.ts` does to one plan, decided without a
 * database so the decision can be tested.
 *
 * Three things change at the deploy that introduces origins, and the dry run
 * has to own up to all of them, not only to the one this script writes:
 *
 * - A counter axis with no origin counted from zero; it now waits for one, and
 *   this writes the current reading as that origin.
 * - A never-serviced calendar plan counted from "now" on every reading, so it
 *   could never come due; it now counts from `createdAt`, and a two-year-old
 *   yearly plan is overdue the moment the new code reads it.
 * - Email reminders are on when nobody set a preference.
 *
 * Together that is a burst — every plan the new reading puts past due, told
 * at once, by email. So a plan that is already due or overdue after the
 * backfill is stamped as told (`lastNotifiedStatus`) without anything being
 * sent: the deploy is not the moment it crossed.
 */

export interface BackfillPlan extends PlanSchedule {
  id: string;
  isEnabled: boolean;
  lastNotifiedStatus: MaintenanceStatus | null;
  Vehicle: { archivedAt: Date | null };
}

export interface BackfillReading {
  odometerMeters: number | null;
  engineSeconds: number | null;
}

export interface BackfillStep {
  /** Origins to write. Empty when the plan has them or the vehicle has no reading. */
  origins: { lastServiceMeters?: number; lastServiceSeconds?: number };
  /** Standing under the code this replaces: null counted from zero, calendar from now. */
  before: MaintenanceStatus;
  /** Standing under the new code, once the origins above are written. */
  after: MaintenanceStatus;
  /** What to mark it told about without telling anyone, or null. */
  stamp: MaintenanceStatus | null;
}

/** Accumulator rows to one reading per vehicle — a Map, not a scan per plan. */
export function readingsByVehicle(
  rows: Array<{ vehicleId: string; kind: string; raw: number; offset: number }>
): Map<string, BackfillReading> {
  const byVehicle = new Map<string, BackfillReading>();
  for (const row of rows) {
    const reading = byVehicle.get(row.vehicleId) ?? { odometerMeters: null, engineSeconds: null };
    if (row.kind === 'ODOMETER') reading.odometerMeters = row.raw + row.offset;
    else reading.engineSeconds = row.raw + row.offset;
    byVehicle.set(row.vehicleId, reading);
  }
  return byVehicle;
}

export function planBackfill(
  plan: BackfillPlan,
  reading: BackfillReading | undefined,
  now: Date
): BackfillStep {
  const odometer = reading?.odometerMeters ?? null;
  const engine = reading?.engineSeconds ?? null;

  const origins: BackfillStep['origins'] = {};
  if (plan.intervalMeters && plan.lastServiceMeters === null && odometer !== null) {
    origins.lastServiceMeters = odometer;
  }
  if (plan.intervalSeconds && plan.lastServiceSeconds === null && engine !== null) {
    origins.lastServiceSeconds = engine;
  }

  // The old code had no idea of a missing reading or a missing origin: both
  // were zero, and every leg voted.
  const before = standingOf(
    {
      ...plan,
      lastServiceMeters: plan.lastServiceMeters ?? 0,
      lastServiceSeconds: plan.lastServiceSeconds ?? 0,
      lastServiceAt: plan.lastServiceAt ?? now,
    },
    {
      odometerMeters: odometer ?? 0,
      engineSeconds: engine ?? 0,
      now,
      hasOdometer: true,
      hasEngineSeconds: true,
    }
  ).status;

  const after = standingOf(
    { ...plan, ...origins },
    {
      odometerMeters: odometer ?? 0,
      engineSeconds: engine ?? 0,
      now,
      hasOdometer: odometer !== null,
      hasEngineSeconds: engine !== null,
    }
  ).status;

  // Only what the next reminder pass would actually send: it skips disabled
  // plans and vehicles off the road, and stamping those would swallow the
  // reminder they are owed when they come back.
  const wouldSend =
    plan.isEnabled &&
    plan.Vehicle.archivedAt === null &&
    after !== 'OK' &&
    plan.lastNotifiedStatus !== after;

  return { origins, before, after, stamp: wouldSend ? after : null };
}
