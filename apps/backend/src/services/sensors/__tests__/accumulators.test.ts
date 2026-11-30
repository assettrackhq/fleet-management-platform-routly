import { describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import { type AccumulatorState, accumulate, calibrate, value } from '../accumulators.js';

/**
 * A running total is not a reading: a wrong one is permanent, and a service
 * schedule is read off it. Each of these is a way to be wrong that produces a
 * plausible number.
 */

const EMPTY: AccumulatorState = {
  raw: 0,
  offset: 0,
  deviceRaw: null,
  lastLat: null,
  lastLon: null,
  lastAt: null,
  lastOn: false,
};

function message(at: string, over: Partial<NormalizedMessage> = {}): NormalizedMessage {
  return {
    ident: 'dev-1',
    timestamp: new Date(at),
    lat: 59.33,
    lon: 18.06,
    altitude: 0,
    speed: 40,
    course: 0,
    satellites: 8,
    hdop: 1,
    positionValid: true,
    ignition: true,
    movement: null,
    gsmSignal: 20,
    batteryVoltage: 4,
    externalVoltage: 13,
    fuelLevel: 50,
    mileage: null,
    rawData: {},
    ...over,
  };
}

/** Folds a sequence, keeping whatever the last message left. */
function fold(kind: 'ODOMETER' | 'ENGINE_HOURS', messages: NormalizedMessage[]) {
  let state = EMPTY;
  for (const m of messages) state = accumulate(kind, state, m) ?? state;
  return state;
}

describe('odometer', () => {
  it('follows what a device counter advanced by, not the number on it', () => {
    // The device has 120 000 km on it from before this system existed. Taking
    // its number would move the reading to 120 000; taking its difference adds
    // the ten kilometres actually driven.
    const state = fold('ODOMETER', [
      message('2026-08-26T10:00:00Z', { mileage: 120_000 }),
      message('2026-08-26T10:30:00Z', { mileage: 120_010 }),
    ]);

    expect(value(state)).toBe(10_000);
  });

  it('re-baselines when a counter goes backwards instead of subtracting', () => {
    // A replaced unit reports from zero. Subtracting would take 120 000 km off
    // the total; the reading must simply stop advancing until it catches up.
    const state = fold('ODOMETER', [
      message('2026-08-26T10:00:00Z', { mileage: 120_000 }),
      message('2026-08-26T10:30:00Z', { mileage: 120_010 }),
      message('2026-08-26T11:00:00Z', { mileage: 0 }),
      message('2026-08-26T11:30:00Z', { mileage: 5 }),
    ]);

    expect(value(state)).toBe(15_000);
  });

  it('integrates the track when the device has no counter', () => {
    const state = fold('ODOMETER', [
      message('2026-08-26T10:00:00Z', { lat: 59.33, lon: 18.06 }),
      message('2026-08-26T10:05:00Z', { lat: 59.34, lon: 18.06 }),
    ]);

    // About 1.1 km north.
    expect(value(state)).toBeGreaterThan(1000);
    expect(value(state)).toBeLessThan(1200);
  });

  it('ignores a jump no vehicle made', () => {
    // A bad fix on the other side of the country. Integrating it adds hundreds
    // of kilometres that nothing later takes back out.
    const state = fold('ODOMETER', [
      message('2026-08-26T10:00:00Z', { lat: 59.33, lon: 18.06 }),
      message('2026-08-26T10:00:30Z', { lat: 55.6, lon: 12.99 }),
    ]);

    expect(value(state)).toBe(0);
  });

  it('leaves the total alone for a message carrying no position at all', () => {
    expect(
      accumulate('ODOMETER', EMPTY, message('2026-08-26T10:00:00Z', { lat: null, lon: null }))
    ).toBeNull();
  });
});

describe('engine hours', () => {
  it('counts the time between two ignition-on messages', () => {
    const state = fold('ENGINE_HOURS', [
      message('2026-08-26T10:00:00Z', { ignition: true }),
      message('2026-08-26T10:05:00Z', { ignition: true }),
    ]);

    expect(value(state)).toBe(300);
  });

  it('stops counting when the engine goes off', () => {
    // Off at 10:05, on again at 15:00: five hours of parking, not of running.
    const state = fold('ENGINE_HOURS', [
      message('2026-08-26T10:00:00Z', { ignition: true }),
      message('2026-08-26T10:05:00Z', { ignition: false }),
      message('2026-08-26T15:00:00Z', { ignition: true }),
      message('2026-08-26T15:01:00Z', { ignition: true }),
    ]);

    expect(value(state)).toBe(360);
  });

  it('refuses to book a signal gap as engine time', () => {
    // A tunnel, a dead SIM, a tracker rebooting. The ignition was on either
    // side and this cannot say what happened between.
    const state = fold('ENGINE_HOURS', [
      message('2026-08-26T10:00:00Z', { ignition: true }),
      message('2026-08-26T11:00:00Z', { ignition: true }),
    ]);

    expect(value(state)).toBe(0);
  });

  it('ignores messages that arrive out of order', () => {
    const state = fold('ENGINE_HOURS', [
      message('2026-08-26T10:05:00Z', { ignition: true }),
      message('2026-08-26T10:00:00Z', { ignition: true }),
    ]);

    expect(value(state)).toBe(0);
  });
});

describe('calibration', () => {
  it('moves the offset and leaves the observations alone', () => {
    const state: AccumulatorState = { ...EMPTY, raw: 10_000 };
    const offset = calibrate(state, 250_000);

    expect(offset).toBe(240_000);
    expect(value({ ...state, offset })).toBe(250_000);
    // What this system observed is unchanged; only what it is added to.
    expect(state.raw).toBe(10_000);
  });

  it('keeps accumulating from the declared figure afterwards', () => {
    const calibrated: AccumulatorState = { ...EMPTY, raw: 10_000, offset: 240_000 };
    const next = accumulate(
      'ODOMETER',
      { ...calibrated, lastLat: 59.33, lastLon: 18.06, lastAt: new Date('2026-08-26T10:00:00Z') },
      message('2026-08-26T10:05:00Z', { lat: 59.34, lon: 18.06 })
    );

    expect(value(next!)).toBeGreaterThan(251_000);
  });
});
