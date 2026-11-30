import { faker, vehicles } from '../data';
import { type DayBucket, dayBuckets, totalsOf, tripsIn } from '../periodTrips';
import { CURRENCY, FUEL_PRICE, QUALITY } from './fuel';
import { calendarDay } from './fuelDays';
import { filterFuelEvents, fuelLevelOn, simulationDay } from './fuelEvents';

/**
 * One vehicle's fuel, for its own page.
 *
 * Each day is the vehicle's logbook trips that began in it, the same trips the
 * fleet overview sums for its row, so the row and the sum of the chart agree;
 * fills, drains and the tank level come from the simulated tank.
 */

interface TimeseriesPoint {
  bucket: string;
  fuelConsumed: number;
  distance: number;
  lPer100Km: number | null;
  avgFuelLevel: number | null;
  fuelCost: number;
  fillCount: number;
  drainCount: number;
  suddenDrainCount: number;
}

function dayPoint(vehicleId: string, bucket: DayBucket): TimeseriesPoint {
  const own = new Set([vehicleId]);
  const date = calendarDay(bucket.start);
  const { distanceKm: distance, fuelLitres: fuelConsumed } = totalsOf(
    tripsIn(bucket.from, bucket.to, own)
  );
  const events = filterFuelEvents({ from: bucket.from, to: bucket.to, vehicleIds: own });
  const drains = events.filter((event) => event.type === 'FUEL_DRAIN');
  const day = simulationDay(bucket.start);
  return {
    bucket: date,
    fuelConsumed,
    distance,
    lPer100Km: distance > 0 ? +((fuelConsumed / distance) * 100).toFixed(1) : null,
    avgFuelLevel: day === null ? null : fuelLevelOn(vehicleId, day),
    fuelCost: +(fuelConsumed * FUEL_PRICE).toFixed(2),
    fillCount: events.length - drains.length,
    drainCount: drains.length,
    suddenDrainCount: drains.filter((event) => event.data.drainType === 'sudden').length,
  };
}

function weekOf(points: TimeseriesPoint[]): TimeseriesPoint {
  const sum = (
    key: 'fuelConsumed' | 'distance' | 'fillCount' | 'drainCount' | 'suddenDrainCount'
  ) => points.reduce((a, p) => a + p[key], 0);
  const levels = points.flatMap((p) => (p.avgFuelLevel === null ? [] : [p.avgFuelLevel]));
  const fuelConsumed = +sum('fuelConsumed').toFixed(1);
  const distance = +sum('distance').toFixed(1);
  return {
    bucket: points[0].bucket,
    fuelConsumed,
    distance,
    lPer100Km: distance > 0 ? +((fuelConsumed / distance) * 100).toFixed(1) : null,
    avgFuelLevel: levels.length
      ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length)
      : null,
    fuelCost: +(fuelConsumed * FUEL_PRICE).toFixed(2),
    fillCount: sum('fillCount'),
    drainCount: sum('drainCount'),
    suddenDrainCount: sum('suddenDrainCount'),
  };
}

export function fuelTimeseries(vehicleId: string, from = '', to = '', bucket = 'day') {
  const v = vehicles.find((x) => x.id === vehicleId);
  // The API's answer for a vehicle it does not know: no rows and no pricing,
  // rather than another vehicle's series under the asked-for id.
  // A trailer has no tank: no series, as for a vehicle without a fuel sensor.
  if (!v || v.assetClass === 'UNPOWERED') {
    return { vehicleId, vehicleName: v?.name ?? 'Vehicle', bucket, from, to, rows: [] };
  }
  const days = dayBuckets(from, to).map((day) => dayPoint(v.id, day));
  const rows =
    bucket === 'week'
      ? Array.from({ length: Math.ceil(days.length / 7) }, (_, i) =>
          weekOf(days.slice(i * 7, i * 7 + 7))
        )
      : days;
  return {
    vehicleId: v.id,
    vehicleName: v.name,
    bucket,
    from,
    to,
    pricePerLiter: FUEL_PRICE,
    currency: CURRENCY,
    rows,
  };
}

export const fuelQuality = {
  from: '',
  to: '',
  rows: vehicles.map((v) => ({
    vehicleId: v.id,
    vehicleName: v.name,
    quality: faker.helpers.arrayElement(QUALITY),
    fuelPoints: faker.number.int({ min: 0, max: 4000 }),
  })),
};
