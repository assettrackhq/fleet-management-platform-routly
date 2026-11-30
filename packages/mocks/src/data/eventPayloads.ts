import { faker } from '../seeded';
import { id, iso } from './primitives';

const ZONES = [
  'Warsaw depot',
  'Customer — Bydgoszcz',
  'Service centre',
  'Fuel station A2',
  'Cold store, Łódź',
];

/** Minutes back from an event's own timestamp, as an ISO string. */
const startedBefore = (at: Date, seconds: number): string =>
  iso(new Date(at.getTime() - seconds * 1000));

/** A point a few kilometres from another one — where a span ended. */
const nearby = (lat: number, lon: number) => ({
  lat: Number((lat + faker.number.float({ min: -0.08, max: 0.08 })).toFixed(5)),
  lon: Number((lon + faker.number.float({ min: -0.12, max: 0.12 })).toFixed(5)),
});

type Payload = { data: Record<string, unknown>; endTimestamp?: string | null };

export function payloadFor(type: string, at: Date, lat: number, lon: number): Payload {
  const int = (min: number, max: number) => faker.number.int({ min, max });
  const float = (min: number, max: number, fractionDigits = 1) =>
    faker.number.float({ min, max, fractionDigits });

  switch (type) {
    case 'TRIP_END': {
      const duration = int(15, 240) * 60;
      const distance = float(4, 380);
      const maxSpeed = int(85, 130);
      const end = nearby(lat, lon);
      return {
        data: {
          duration,
          distance,
          maxSpeed,
          avgSpeed: Math.round(distance / (duration / 3600)),
          avgMovingSpeed: int(40, 80),
          endLat: end.lat,
          endLon: end.lon,
          startTimestamp: startedBefore(at, duration),
          endReason: 'ignition_off',
          pointCount: int(60, 900),
        },
      };
    }
    case 'SPEEDING_END': {
      const duration = int(40, 420);
      const threshold = faker.helpers.arrayElement([50, 70, 90, 140]);
      const maxSpeed = threshold + int(8, 35);
      // One point, read once: two calls would take the latitude of one place
      // and the longitude of another.
      const end = nearby(lat, lon);
      return {
        data: {
          duration,
          maxSpeed,
          threshold,
          maxExcessSpeed: maxSpeed - threshold,
          endSpeed: threshold - int(1, 10),
          startTimestamp: startedBefore(at, duration),
          endLat: end.lat,
          endLon: end.lon,
        },
      };
    }
    case 'SPEEDING_START': {
      const threshold = faker.helpers.arrayElement([50, 70, 90, 140]);
      const speed = threshold + int(6, 30);
      return { data: { speed, threshold, excessSpeed: speed - threshold } };
    }
    case 'IDLE_END':
    case 'STOP':
    case 'PARKING': {
      const duration = int(4, 180) * 60;
      const end = nearby(lat, lon);
      return {
        data: {
          duration,
          startTimestamp: startedBefore(at, duration),
          endLat: end.lat,
          endLon: end.lon,
        },
      };
    }
    case 'IDLE_START':
      return { data: { threshold: 5 } };
    case 'HARSH_BRAKING':
    case 'HARSH_ACCELERATION':
    case 'HARSH_CORNERING':
      return { data: { speed: int(30, 95), gForce: float(0.32, 0.78, 2), duration: int(1, 4) } };
    case 'FUEL_FILL': {
      const previousLevel = float(20, 90);
      const fillAmount = float(30, 180);
      return {
        data: { previousLevel, newLevel: previousLevel + fillAmount, fillAmount },
      };
    }
    case 'FUEL_DRAIN': {
      const previousLevel = float(80, 300);
      const drainAmount = float(25, 120);
      return {
        data: {
          previousLevel,
          newLevel: Math.max(0, previousLevel - drainAmount),
          drainAmount,
          drainType: 'sudden',
          speed: 0,
        },
      };
    }
    case 'LOW_FUEL':
      return { data: { parameter: 'fuel', value: int(4, 14), threshold: 15 } };
    case 'GEOFENCE_DWELL_MAX':
      return {
        data: { geofenceName: faker.helpers.arrayElement(ZONES), dwellMinutes: int(65, 240) },
      };
    case 'GEOFENCE_ENTER':
    case 'GEOFENCE_EXIT':
      return { data: { geofenceId: id('geo'), geofenceName: faker.helpers.arrayElement(ZONES) } };
    case 'DRIVER_CHANGED':
      return { data: { fromDriverId: id('drv'), toDriverId: id('drv'), driverKey: id('key') } };
    default:
      return { data: {} };
  }
}
