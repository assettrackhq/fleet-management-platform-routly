import type { DurationTriggerConfig } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { evaluateDuration, initialDurationState } from '../duration.js';
import { atSeconds, makeMessage } from './helpers.js';

const BASE = '2026-01-01T00:00:00.000Z';

// Condition: speed > 5 must hold for >= 60s
const config: DurationTriggerConfig = {
  condition: { field: 'speed', operator: 'gt', value: 5 },
  minDuration: 60,
};

describe('evaluateDuration', () => {
  it('does not fire before minDuration elapses, then fires once after', () => {
    const state = initialDurationState();

    // Condition rises at t=0
    let r = evaluateDuration(makeMessage({ timestamp: new Date(BASE), speed: 10 }), config, state);
    expect(r.triggered).toBe(false);
    expect(state.since).toBe(BASE);

    // Still true at t=30s — not yet
    r = evaluateDuration(makeMessage({ timestamp: atSeconds(BASE, 30), speed: 12 }), config, state);
    expect(r.triggered).toBe(false);

    // At t=60s — fires
    r = evaluateDuration(makeMessage({ timestamp: atSeconds(BASE, 60), speed: 12 }), config, state);
    expect(r.triggered).toBe(true);
    expect(r.data?.durationSeconds).toBe(60);
    expect(r.data?.field).toBe('speed');
  });

  it('does not re-fire while the condition stays continuously true', () => {
    const state = initialDurationState();
    evaluateDuration(makeMessage({ timestamp: new Date(BASE), speed: 10 }), config, state);
    const fired = evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 70), speed: 10 }),
      config,
      state
    );
    expect(fired.triggered).toBe(true);

    // Subsequent messages while still true must not re-fire
    const again = evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 120), speed: 10 }),
      config,
      state
    );
    expect(again.triggered).toBe(false);
  });

  it('resets when the condition goes false and can fire again next active period', () => {
    const state = initialDurationState();
    evaluateDuration(makeMessage({ timestamp: new Date(BASE), speed: 10 }), config, state);
    evaluateDuration(makeMessage({ timestamp: atSeconds(BASE, 70), speed: 10 }), config, state); // fires

    // Condition goes false -> reset
    const reset = evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 80), speed: 0 }),
      config,
      state
    );
    expect(reset.triggered).toBe(false);
    expect(state.since).toBeNull();
    expect(state.fired).toBe(false);

    // New active period rises again
    evaluateDuration(makeMessage({ timestamp: atSeconds(BASE, 100), speed: 9 }), config, state);
    const second = evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 200), speed: 9 }),
      config,
      state
    );
    expect(second.triggered).toBe(true);
  });

  it('fires immediately when minDuration is 0', () => {
    const immediate: DurationTriggerConfig = {
      condition: { field: 'speed', operator: 'gt', value: 5 },
      minDuration: 0,
    };
    const state = initialDurationState();
    const r = evaluateDuration(
      makeMessage({ timestamp: new Date(BASE), speed: 10 }),
      immediate,
      state
    );
    expect(r.triggered).toBe(true);
    expect(r.data?.durationSeconds).toBe(0);
  });

  it('does not fire once elapsed exceeds maxDuration', () => {
    const bounded: DurationTriggerConfig = {
      condition: { field: 'speed', operator: 'gt', value: 5 },
      minDuration: 60,
      maxDuration: 120,
    };
    const state = initialDurationState();
    evaluateDuration(makeMessage({ timestamp: new Date(BASE), speed: 10 }), bounded, state);

    // First post-min message arrives only at t=200s (> maxDuration) -> must NOT fire
    const late = evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 200), speed: 10 }),
      bounded,
      state
    );
    expect(late.triggered).toBe(false);
  });

  it('fires within the [minDuration, maxDuration] window', () => {
    const bounded: DurationTriggerConfig = {
      condition: { field: 'speed', operator: 'gt', value: 5 },
      minDuration: 60,
      maxDuration: 120,
    };
    const state = initialDurationState();
    evaluateDuration(makeMessage({ timestamp: new Date(BASE), speed: 10 }), bounded, state);
    const inWindow = evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 90), speed: 10 }),
      bounded,
      state
    );
    expect(inWindow.triggered).toBe(true);
  });

  it('reads an on/off field as 1 or 0', () => {
    const ignitionOn: DurationTriggerConfig = {
      condition: { field: 'ignition', operator: 'eq', value: 1 },
      minDuration: 60,
    };
    const state = initialDurationState();

    evaluateDuration(makeMessage({ timestamp: new Date(BASE), ignition: true }), ignitionOn, state);
    expect(state.since).toBe(BASE);
    const fired = evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 60), ignition: true }),
      ignitionOn,
      state
    );
    expect(fired.triggered).toBe(true);
    expect(fired.data?.field).toBe('ignition');

    evaluateDuration(
      makeMessage({ timestamp: atSeconds(BASE, 70), ignition: false }),
      ignitionOn,
      state
    );
    expect(state.since).toBeNull();
  });
});
