import { describe, expect, it } from 'vitest';
import { activities } from '../activity';
import { vehicles } from '../data';
import { routeAt } from '../planRoute';
import { sampleAt, snapBack } from './model';

/**
 * The Data tab's messages tell the day strip's story: parked means standing
 * with the engine off, a trip is the only time the odometer moves, and the
 * newest message is the fixture's own reading.
 */
describe('messages from the planned week', () => {
  const truck = vehicles.find((v) => v.assetClass !== 'UNPOWERED' && v.lastPosition)!;
  const lastAt = Date.parse(truck.lastPosition?.timestamp ?? '');
  const own = activities.filter((row) => row.vehicleId === truck.id && row.end !== null);
  const inside = (row: (typeof own)[number]) => {
    const begin = Date.parse(row.begin);
    const end = Date.parse(row.end ?? row.begin);
    return [begin + 60_000, (begin + end) / 2, end - 60_000].map((t) => snapBack(truck, t) ?? t);
  };

  it('stands still, engine off and counters frozen, through a parking', () => {
    for (const parking of own.filter((row) => row.type === 'parking').slice(-6)) {
      const samples = inside(parking).map((t) => sampleAt(truck, t)!);
      expect(samples.every((s) => s.speed === 0 && !s.ignition)).toBe(true);
      expect(new Set(samples.map((s) => s.mileage)).size).toBe(1);
      expect(new Set(samples.map((s) => s.params['can.engine.motorhours'])).size).toBe(1);
      expect(new Set(samples.map((s) => `${s.lat},${s.lon}`)).size).toBe(1);
    }
  });

  it('drives, with the odometer rising, only on a trip', () => {
    for (const trip of own.filter((row) => row.type === 'trip').slice(-6)) {
      const [, middle] = inside(trip);
      const before = sampleAt(truck, snapBack(truck, Date.parse(trip.begin) - 60_000)!)!;
      const during = sampleAt(truck, middle)!;
      expect(during.speed).toBeGreaterThan(0);
      expect(during.ignition).toBe(true);
      expect(during.mileage).toBeGreaterThan(before.mileage);
    }
  });

  it('idles with the engine on and the wheels still', () => {
    for (const idle of own.filter((row) => row.type === 'idle').slice(-4)) {
      const sample = sampleAt(truck, inside(idle)[1])!;
      expect(sample).toMatchObject({ speed: 0, ignition: true });
    }
  });

  it('follows the planned route and ends on the fixture’s reading', () => {
    const t = snapBack(truck, lastAt - 3 * 3_600_000)!;
    const sample = sampleAt(truck, t)!;
    expect({ lat: sample.lat, lon: sample.lon }).toMatchObject({
      lat: routeAt(truck.id, t)?.lat,
      lon: routeAt(truck.id, t)?.lon,
    });
    const newest = sampleAt(truck, lastAt)!;
    expect(newest.mileage).toBeCloseTo(truck.lastPosition?.mileage ?? 0, 1);
    expect(newest.fuelLevel).toBe(truck.lastPosition?.fuelLevel);
  });

  it('only crosses the limit inside the plan’s speeding', () => {
    const limit = truck.speedLimit ?? 90;
    const speeding = own.filter((row) => row.type === 'speeding');
    const crossed = (t: number) =>
      speeding.some((row) => t >= Date.parse(row.begin) && t <= Date.parse(row.end ?? row.begin));
    for (let t = snapBack(truck, lastAt - 86_400_000)!; t <= lastAt; t += 30_000) {
      const sample = sampleAt(truck, t);
      if (sample && sample.speed > limit) expect(crossed(t)).toBe(true);
    }
  });
});
