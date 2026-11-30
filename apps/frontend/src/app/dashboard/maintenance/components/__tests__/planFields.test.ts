import { describe, expect, it } from 'vitest';
import type { MaintenancePlanView } from '@/lib/api';
import { clocksOf, originPatch } from '../planFields';

// Only the fields the form reads; the rest of the view does not matter here.
const plan = {
  intervalKm: 15_000,
  intervalHours: null,
  intervalDays: 365,
  leadKm: null,
  leadHours: null,
  leadDays: null,
  lastServiceAt: '2026-03-10T12:00:00.000Z',
  lastServiceKm: 104_000,
  lastServiceHours: null,
} as MaintenancePlanView;

describe('originPatch', () => {
  it('sends no origin keys for a plan whose journal owns the origin', () => {
    const clocks = { ...clocksOf(plan), lastKm: '1' };
    expect(originPatch(plan, clocks, true)).toEqual({});
  });

  it('sends no origin keys when nothing in the origin changed', () => {
    expect(originPatch(plan, clocksOf(plan), false)).toEqual({});
  });

  it('sends only the origin fields that were changed', () => {
    const clocks = { ...clocksOf(plan), lastKm: '110000' };
    expect(originPatch(plan, clocks, false)).toEqual({ lastServiceKm: 110_000 });
    expect(originPatch(plan, { ...clocksOf(plan), lastKm: '' }, false)).toEqual({
      lastServiceKm: null,
    });
  });

  it('sends everything typed for a new plan', () => {
    const clocks = { ...clocksOf(null), lastKm: '5000' };
    expect(originPatch(null, clocks, false)).toEqual({
      lastServiceAt: null,
      lastServiceKm: 5000,
      lastServiceHours: null,
    });
  });
});
