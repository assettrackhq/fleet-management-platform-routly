import { describe, expect, it } from 'vitest';
import type { EcoState, Event } from '../../../types/index.js';
import { makeMessage } from '../../calculators/__tests__/helpers.js';
import { EcoDrivingCalculator } from '../../calculators/EcoDrivingCalculator.js';
import { tripFuelUsed } from '../tripFuel.js';

const VEHICLE = 'vehicle-trip-fuel';
const BASE = new Date('2026-10-01T06:00:00Z').getTime();
const at = (sec: number) => new Date(BASE + sec * 1000);

/** One message every ten seconds carrying `levels`, closed by a TRIP_END. */
function finishTrip(levels: Array<number | null>): Event {
  const calc = new EcoDrivingCalculator();
  let state = calc.getInitialState() as EcoState;
  levels.forEach((fuelLevel, i) => {
    const prior: Event[] =
      i === 0 ? [{ vehicleId: VEHICLE, type: 'TRIP_START', timestamp: at(0), data: {} }] : [];
    const message = makeMessage({ timestamp: at(i * 10), ignition: true, speed: 50, fuelLevel });
    state = calc.process(message, VEHICLE, state, prior).newState as EcoState;
  });

  const end: Event = {
    vehicleId: VEHICLE,
    type: 'TRIP_END',
    timestamp: at(levels.length * 10),
    data: { distance: 40, duration: levels.length * 10 },
  };
  const closing = makeMessage({
    timestamp: end.timestamp,
    ignition: false,
    speed: 0,
    fuelLevel: levels[levels.length - 1],
  });
  calc.process(closing, VEHICLE, state, [end]);
  return end;
}

describe('fuel used on the trip row', () => {
  it('is what the tank lost over the trip', () => {
    // 300 L down to 281; each end is the median of three readings (299, 281).
    const levels = Array.from({ length: 20 }, (_, i) => 300 - i);
    expect(tripFuelUsed(finishTrip(levels))).toBe(18);
  });

  it('counts a refuel on the way as fuel put in, not fuel gained', () => {
    // Burns 10 L, takes on 100, burns 10 more.
    const levels = [
      ...Array.from({ length: 10 }, (_, i) => 200 - i),
      ...Array.from({ length: 10 }, (_, i) => 291 - i),
    ];
    const used = tripFuelUsed(finishTrip(levels));
    expect(used).toBeGreaterThan(15);
    expect(used).toBeLessThan(25);
  });

  it('stays empty for a vehicle without a fuel sensor', () => {
    expect(tripFuelUsed(finishTrip(Array.from({ length: 20 }, () => null)))).toBeNull();
  });

  it('stays empty for a trip the sensor mostly sat out', () => {
    const levels: Array<number | null> = Array.from({ length: 20 }, () => null);
    levels[0] = 300;
    levels[19] = 260;
    expect(tripFuelUsed(finishTrip(levels))).toBeNull();
  });

  it('stays empty when the trip was never scored', () => {
    expect(tripFuelUsed({})).toBeNull();
  });
});
