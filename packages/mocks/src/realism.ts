import type { VehicleStats } from '@routly/shared';
import { faker } from './seeded';

/**
 * Makes the demo dataset survive being looked at.
 *
 * Two things gave it away before:
 *
 *  1. Positions were drawn uniformly from a box around Warsaw, which puts
 *     trucks in the Vistula, in forests and in open fields. Vehicles are now
 *     placed near points on real road corridors, with only a small jitter.
 *
 *  2. Per-vehicle stats were independent random numbers, so a vehicle could
 *     show 0 km with 12 trips, or 180 litres burned over 5 km. They are now
 *     derived from one another, so any two figures a customer compares agree.
 */

export type Cat = 'truck' | 'reefer' | 'van' | 'pickup' | 'trailer';

/**
 * Anchor points on roads around Warsaw: the S8/S2 ring, the main radial routes
 * and a few logistics areas. Coordinates sit on the carriageway, so a marker
 * with a little jitter still reads as "on a road".
 */
const ROAD_ANCHORS: Array<[number, number]> = [
  [52.2926, 20.9494], // S8, Bemowo
  [52.3161, 21.0225], // S8, Marki interchange approach
  [52.2549, 21.1355], // S2 east, Wawer
  [52.1798, 21.0421], // S2 south, Ursynów
  [52.1965, 20.9312], // S2/S79 Opacz
  [52.1657, 20.9671], // S79 toward the airport
  [52.2402, 20.9846], // Wola, Kasprzaka
  [52.2705, 21.0392], // Żoliborz, Słowackiego
  [52.2243, 21.0736], // Praga, Targowa
  [52.3402, 20.9633], // Łomianki, DK7 north
  [52.1361, 21.0623], // Piaseczno, DK79 south
  [52.4048, 20.9211], // Nowy Dwór direction
  [52.2087, 21.1874], // Sulejówek, DK2 east
  [52.2822, 20.8365], // Ożarów, DK92 west — warehousing belt
  [52.1502, 20.8181], // Nadarzyn, logistics park
];

/** A position on (or beside) a road, rather than anywhere inside a bounding box. */
export function roadPosition(): { lat: number; lon: number } {
  const [lat, lon] = faker.helpers.arrayElement(ROAD_ANCHORS);
  // ±~150 m: enough to spread markers along the corridor, small enough to stay
  // on the road network at normal map zoom.
  const jitter = () => faker.number.float({ min: -0.0015, max: 0.0015, fractionDigits: 5 });
  return { lat: lat + jitter(), lon: lon + jitter() };
}

/** Typical litres per 100 km, by vehicle class. */
const CONSUMPTION_L_PER_100KM: Record<Cat, [number, number]> = {
  truck: [28, 34],
  reefer: [30, 38], // the fridge unit adds load
  van: [9, 13],
  pickup: [8, 11],
  trailer: [0, 0], // no engine, no tank — the tractor's figures, not its own
};

/**
 * One vehicle's litres per 100 km, at a fixed point `at` (0–1) in its class
 * range rather than a fresh draw, so the seeded dataset after it is unchanged.
 * A trailer has no engine and no tank, so it has no rate at all: null.
 */
export function consumptionFor(cat: Cat, at: number): number | null {
  if (cat === 'trailer') return null;
  const [min, max] = CONSUMPTION_L_PER_100KM[cat];
  return Number((min + (max - min) * at).toFixed(1));
}

/** Plausible lifetime odometer, by class — a new van is not a 700 000 km tractor. */
const ODOMETER_KM: Record<Cat, [number, number]> = {
  truck: [180_000, 720_000],
  reefer: [120_000, 480_000],
  van: [20_000, 190_000],
  pickup: [15_000, 140_000],
  trailer: [40_000, 260_000], // counted off the axle, so it has one
};

export function odometerFor(cat: Cat): number {
  const [min, max] = ODOMETER_KM[cat];
  return faker.number.int({ min, max });
}

/**
 * One day of activity for a vehicle, internally consistent.
 *
 * Everything hangs off trip count and average trip length: distance follows
 * from those, moving time from distance and a plausible average speed, fuel
 * from distance and the class consumption, and incident counts scale with
 * distance instead of being drawn independently.
 */
export function coherentDayStats(cat: Cat): VehicleStats {
  const longRange = cat !== 'van' && cat !== 'pickup';

  const trips = faker.number.int({ min: 0, max: longRange ? 6 : 12 });
  if (trips === 0) {
    // A vehicle that did not move must not report distance, fuel or incidents.
    return {
      distance: 0,
      maxSpeed: 0,
      avgSpeed: 0,
      points: faker.number.int({ min: 40, max: 260 }), // parked, still reporting
      trips: 0,
      speedingCount: 0,
      harshCount: 0,
      idleMinutes: 0,
      fuelUsed: 0,
    };
  }

  const avgTripKm = longRange
    ? faker.number.float({ min: 45, max: 130, fractionDigits: 1 })
    : faker.number.float({ min: 6, max: 28, fractionDigits: 1 });
  const distance = Number((trips * avgTripKm).toFixed(1));

  // Average speed over the whole day, including town sections and stops.
  const avgSpeed = longRange
    ? faker.number.int({ min: 46, max: 68 })
    : faker.number.int({ min: 22, max: 42 });
  const movingHours = distance / avgSpeed;

  // Top speed always exceeds the average, and stays under the class limiter.
  const ceiling = longRange ? 92 : 128;
  const maxSpeed = Math.min(ceiling, avgSpeed + faker.number.int({ min: 12, max: 40 }));

  const [cMin, cMax] = CONSUMPTION_L_PER_100KM[cat];
  const perHundred = faker.number.float({ min: cMin, max: cMax, fractionDigits: 1 });
  const fuelUsed = Number(((distance * perHundred) / 100).toFixed(1));

  // Telemetry points ≈ one per 30 s of engine-on time, plus parked reporting.
  const points = Math.round(movingHours * 120) + faker.number.int({ min: 30, max: 160 });

  // Incidents scale with exposure: roughly per 100 km driven.
  const per100 = distance / 100;
  const speedingCount = faker.number.int({ min: 0, max: Math.max(1, Math.round(per100 * 1.4)) });
  const harshCount = faker.number.int({ min: 0, max: Math.max(1, Math.round(per100 * 2.2)) });

  // Idling is a fraction of the working day, larger for delivery work.
  // Idling takes an engine. A trailer standing at a bay is at rest, not idling,
  // and a figure in that column would be counted into the fleet's idle total.
  const idleMinutes =
    cat === 'trailer' ? 0 : Math.round(movingHours * 60 * (longRange ? 0.12 : 0.3));

  return {
    distance,
    maxSpeed,
    avgSpeed,
    points,
    trips,
    speedingCount,
    harshCount,
    idleMinutes,
    fuelUsed,
  };
}

/**
 * Fuel level consistent with the day's consumption: a vehicle that burned a lot
 * is more likely to be showing a low tank.
 */
export function tankLevelAfter(fuelUsed: number, cat: Cat): number {
  const tank = cat === 'truck' || cat === 'reefer' ? 600 : 70;
  const startPct = faker.number.int({ min: 55, max: 100 });
  const burnedPct = Math.min(startPct - 5, Math.round((fuelUsed / tank) * 100));
  return Math.max(6, startPct - Math.max(0, burnedPct));
}
