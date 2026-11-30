import { describe, expect, it } from 'vitest';
import {
  type ActivityTransition,
  applyStatefulTransition,
  emptyTransitions,
} from '../dynamicEvents.activities.js';

function setup(openId: string | null = null) {
  const openActivities = new Map<string, string>();
  if (openId) openActivities.set('v1|overspeed', openId);
  const transitions: ActivityTransition = emptyTransitions();
  const call = (overrides: Partial<Parameters<typeof applyStatefulTransition>[0]> = {}) =>
    applyStatefulTransition({
      openActivities,
      transitions,
      vehicleId: 'v1',
      slug: 'overspeed',
      conditionTrue: true,
      fired: true,
      level: true,
      at: new Date('2026-10-07T12:00:00Z'),
      ...overrides,
    });
  return { openActivities, transitions, call };
}

describe('applyStatefulTransition', () => {
  it('opens on the first true message and emits it', () => {
    const { openActivities, transitions, call } = setup();
    expect(call()).toBe(true);
    expect(transitions.opens).toHaveLength(1);
    expect(transitions.opens[0]).toMatchObject({
      vehicleId: 'v1',
      type: 'overspeed',
      end: null,
    });
    expect(openActivities.get('v1|overspeed')).toBe('pending:0');
  });

  it('swallows level repeats while open', () => {
    const { transitions, call } = setup('act-1');
    expect(call({ conditionTrue: true, fired: true, level: true })).toBe(false);
    expect(transitions.opens).toHaveLength(0);
    expect(transitions.closes).toHaveLength(0);
  });

  it('passes edge fires through while open, exits included', () => {
    const { transitions, call } = setup('act-1');
    expect(call({ conditionTrue: true, fired: true, level: false })).toBe(true);
    expect(call({ conditionTrue: false, fired: true, level: false })).toBe(true);
    expect(transitions.closes).toEqual([{ id: 'act-1', end: new Date('2026-10-07T12:00:00Z') }]);
  });

  it('ends the pending open in place when the stint closes inside the batch', () => {
    const { openActivities, transitions, call } = setup();
    call({ conditionTrue: true, fired: true, level: true, at: new Date('2026-10-07T12:00:00Z') });
    expect(
      call({
        conditionTrue: false,
        fired: false,
        level: true,
        at: new Date('2026-10-07T12:05:00Z'),
      })
    ).toBe(false);
    // No row exists yet to update, so the end lands on the open that will
    // create it. Nothing to close separately.
    expect(transitions.closes).toHaveLength(0);
    expect(transitions.opens).toHaveLength(1);
    expect(transitions.opens[0]?.end).toEqual(new Date('2026-10-07T12:05:00Z'));
    expect(openActivities.has('v1|overspeed')).toBe(false);
  });

  it('reopens after an in-batch close as a second interval', () => {
    const { transitions, call } = setup();
    call({ conditionTrue: true, at: new Date('2026-10-07T12:00:00Z') });
    call({ conditionTrue: false, fired: false, at: new Date('2026-10-07T12:01:00Z') });
    call({ conditionTrue: true, at: new Date('2026-10-07T12:02:00Z') });
    expect(transitions.opens).toHaveLength(2);
    expect(transitions.opens[0]?.end).toEqual(new Date('2026-10-07T12:01:00Z'));
    expect(transitions.opens[1]?.end).toBeNull();
  });

  it('stays silent with no condition and no open row', () => {
    const { transitions, call } = setup();
    expect(call({ conditionTrue: false, fired: false, level: true })).toBe(false);
    expect(transitions.opens).toHaveLength(0);
    expect(transitions.closes).toHaveLength(0);
  });
});
