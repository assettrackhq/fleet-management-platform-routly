import { describe, expect, it } from 'vitest';
import {
  type BackfillPlan,
  planBackfill,
  readingsByVehicle,
} from '../../scripts/lib/maintenanceBackfill.js';

/**
 * The deploy-time backfill decides, per plan, what origin to write, how its
 * standing moves against the semantics it replaces, and whether to mark it as
 * already told so the first tick after the deploy is not a burst of email.
 */

const KM = 1000;
const DAY_MS = 86_400_000;
const NOW = new Date('2026-10-06T12:00:00Z');

function plan(over: Partial<BackfillPlan> = {}): BackfillPlan {
  return {
    id: 'plan_1',
    intervalMeters: null,
    intervalSeconds: null,
    intervalDays: null,
    leadMeters: null,
    leadSeconds: null,
    leadDays: null,
    lastServiceAt: null,
    lastServiceMeters: null,
    lastServiceSeconds: null,
    createdAt: new Date('2026-09-01T00:00:00Z'),
    isEnabled: true,
    lastNotifiedStatus: null,
    Vehicle: { archivedAt: null },
    ...over,
  };
}

describe('readingsByVehicle', () => {
  it('folds both accumulators of a vehicle into one reading', () => {
    const readings = readingsByVehicle([
      { vehicleId: 'v1', kind: 'ODOMETER', raw: 1000, offset: 500 },
      { vehicleId: 'v1', kind: 'ENGINE_HOURS', raw: 3600, offset: 0 },
      { vehicleId: 'v2', kind: 'ODOMETER', raw: 7, offset: 0 },
    ]);
    expect(readings.get('v1')).toEqual({ odometerMeters: 1500, engineSeconds: 3600 });
    expect(readings.get('v2')).toEqual({ odometerMeters: 7, engineSeconds: null });
  });
});

describe('planBackfill', () => {
  it('snapshots the reading into a plan that counted from zero', () => {
    const step = planBackfill(
      plan({ intervalMeters: 10_000 * KM }),
      { odometerMeters: 90_000 * KM, engineSeconds: null },
      NOW
    );
    expect(step.origins).toEqual({ lastServiceMeters: 90_000 * KM });
    expect(step.before).toBe('OVERDUE');
    expect(step.after).toBe('OK');
    expect(step.stamp).toBeNull();
  });

  it('leaves a plan without a reading without an origin', () => {
    const step = planBackfill(plan({ intervalMeters: 10_000 * KM }), undefined, NOW);
    expect(step.origins).toEqual({});
    expect(step.after).toBe('OK');
  });

  it('counts a calendar plan that flips overdue, and marks it told', () => {
    // Old semantics: no service on record counted from now and never came
    // due. New: from creation, so a yearly plan written two years ago is late.
    const step = planBackfill(
      plan({ intervalDays: 365, createdAt: new Date(NOW.getTime() - 730 * DAY_MS) }),
      undefined,
      NOW
    );
    expect(step.before).toBe('OK');
    expect(step.after).toBe('OVERDUE');
    expect(step.stamp).toBe('OVERDUE');
  });

  it('does not stamp what was already said', () => {
    const step = planBackfill(
      plan({
        intervalDays: 30,
        lastServiceAt: new Date(NOW.getTime() - 40 * DAY_MS),
        lastNotifiedStatus: 'OVERDUE',
      }),
      undefined,
      NOW
    );
    expect(step.after).toBe('OVERDUE');
    expect(step.stamp).toBeNull();
  });

  it('does not stamp a plan the reminder pass would skip anyway', () => {
    const old = { intervalDays: 365, createdAt: new Date(NOW.getTime() - 730 * DAY_MS) };
    expect(planBackfill(plan({ ...old, isEnabled: false }), undefined, NOW).stamp).toBeNull();
    expect(
      planBackfill(plan({ ...old, Vehicle: { archivedAt: new Date() } }), undefined, NOW).stamp
    ).toBeNull();
  });

  it('stamps a due-soon plan as due-soon, not as overdue', () => {
    const step = planBackfill(
      plan({ intervalMeters: 10_000 * KM, lastServiceMeters: 80_000 * KM }),
      { odometerMeters: 89_500 * KM, engineSeconds: null },
      NOW
    );
    expect(step.origins).toEqual({});
    expect(step.stamp).toBe('DUE_SOON');
  });
});
