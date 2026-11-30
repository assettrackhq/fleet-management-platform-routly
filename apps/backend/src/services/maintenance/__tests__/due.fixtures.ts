import type { PlanSchedule, VehicleReadings } from '../due.js';

export const NOW = new Date('2026-06-01T12:00:00Z');

export function plan(overrides: Partial<PlanSchedule> = {}): PlanSchedule {
  return {
    intervalMeters: null,
    intervalSeconds: null,
    intervalDays: null,
    leadMeters: null,
    leadSeconds: null,
    leadDays: null,
    lastServiceAt: null,
    // A vehicle new off the lot, origin taken at zero. A null origin is a
    // different thing — no snapshot yet — and has its own tests below.
    lastServiceMeters: 0,
    lastServiceSeconds: 0,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

export function readings(overrides: Partial<VehicleReadings> = {}): VehicleReadings {
  return { odometerMeters: 0, engineSeconds: 0, now: NOW, ...overrides };
}

export const KM = 1000;
