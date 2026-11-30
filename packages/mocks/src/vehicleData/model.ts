import type { VehicleResponse } from '../contractSupport';
import { curvedMotion, plannedMotion } from './motion';
import { hash, kindOf, noise, round } from './seed';

/**
 * What one demo vehicle's tracker sent at any moment, as a pure function of
 * the vehicle and the time.
 *
 * A week of messages at thirty-second spacing is twenty thousand rows per
 * vehicle, too many to hold for a fleet of two dozen, and the log, the charts
 * and the live state have to agree about every one of them. So nothing is
 * stored: a message is computed when asked for — from the planned week the day
 * strip and the track are drawn from (`motion.ts`), and a hash of
 * `(vehicle, time)` for the noise rather than the shared `faker` stream, which
 * at request time would shift every fixture generated after it.
 *
 * The newest message is the fixture's own `lastPosition`, so the state, the
 * fleet board and the log all show the same last reading.
 */

export const STEP_MS = 30_000;

export interface Sample {
  timestamp: string;
  lat: number;
  lon: number;
  speed: number;
  course: number;
  ignition: boolean;
  fuelLevel: number | null;
  mileage: number;
  altitude: number;
  satellites: number;
  hdop: number;
  gsmSignal: number;
  externalVoltage: number;
  batteryVoltage: number;
  /** The open map, by the provider's names. A trailer's has no engine in it. */
  params: Record<string, number>;
}

export { kindOf, noise };

export function sampleAt(vehicle: VehicleResponse, t: number): Sample | null {
  const last = vehicle.lastPosition;
  if (!last) return null;
  const lastAt = new Date(last.timestamp).getTime();
  if (t > lastAt) return null;

  const id = vehicle.id;
  const kind = kindOf(vehicle);
  const powered = kind !== 'trailer';
  const slot = Math.round(t / STEP_MS);
  const jitter = (channel: number) => noise(`${id}:${channel}`, slot) - 0.5;
  const isLast = t === lastAt;

  const motion = plannedMotion(vehicle, t, jitter(1)) ?? curvedMotion(vehicle, t, jitter(1));
  if (!motion) return null;
  // The newest message is the fixture's own position, word for word.
  const speed = isLast ? last.speed : motion.speed;
  const moving = speed > 5;
  const ignition = powered && (isLast ? Boolean(last.ignition) : motion.ignition);
  const fuelLevel = motion.fuelLevel;
  const mileage = isLast ? round(last.mileage ?? motion.mileage, 1) : motion.mileage;
  const twentyFour = kind === 'truck' || kind === 'reefer' || kind === 'trailer';
  const externalVoltage = round(
    !powered
      ? moving
        ? 27.4 + jitter(2) * 0.4
        : 0
      : (twentyFour ? (ignition ? 27.8 : 25.2) : ignition ? 14.1 : 12.6) + jitter(2) * 0.3,
    1
  );
  const batteryVoltage = round(4.05 + jitter(3) * 0.08, 2);
  const gsmSignal = round(78 + jitter(4) * 30);
  const hdop = round(0.9 + jitter(5) * 0.6, 1);
  const course = isLast ? (last.course ?? 0) : motion.course;

  const params: Record<string, number> = {
    'gsm.signal': round(-62 - (1 - gsmSignal / 100) * 50),
    'gsm.operator.code': 26001 + (hash(id) % 3),
    'gnss.hdop': hdop,
    'io.ext.voltage': externalVoltage,
    'io.battery.voltage': batteryVoltage,
    'movement.status': moving ? 1 : 0,
    // The door: opened at a stop for a van, shut on the road for everyone.
    din2: !moving && (kind === 'van' || noise(id, slot >> 6) > 0.8) ? 1 : 0,
  };
  if (powered) {
    params.din1 = ignition ? 1 : 0;
    params['can.engine.rpm'] = ignition
      ? round(moving ? 900 + speed * 13 + jitter(6) * 120 : 650 + jitter(6) * 30)
      : 0;
    // Warm while the engine runs, cooling towards the air through a parking.
    params['can.engine.temperature'] = round(
      ignition ? 86 + jitter(7) * 6 : 14 + 72 * motion.warmth + jitter(7) * 2
    );
    params['can.throttle.pedal.level'] = moving ? round(18 + jitter(8) * 30 + speed / 4) : 0;
    params['can.engine.motorhours'] = motion.motorhours;
    if (fuelLevel !== null) params['can.fuel.volume'] = fuelLevel;
  }
  if (kind === 'reefer') params['temperature.1'] = round(-18 + jitter(9) * 2.5, 1);
  if (kind === 'trailer') {
    params['ebs.axle.load'] = round(18_000 + noise(id, slot >> 8) * 6_000);
    params['tire.pressure.1'] = round(8.6 + jitter(10) * 0.3, 1);
  }

  return {
    timestamp: new Date(t).toISOString(),
    lat: isLast ? last.lat : motion.lat,
    lon: isLast ? (last.lon ?? 0) : motion.lon,
    speed,
    course,
    ignition,
    fuelLevel,
    mileage,
    altitude: round(105 + 20 * Math.sin(motion.wander * 3)),
    satellites: round(12 + jitter(11) * 6),
    hdop,
    gsmSignal,
    externalVoltage,
    batteryVoltage,
    params,
  };
}

/** The grid's newest point at or before `t`, so every caller samples the same instants. */
export function snapBack(vehicle: VehicleResponse, t: number): number | null {
  if (!vehicle.lastPosition) return null;
  const lastAt = new Date(vehicle.lastPosition.timestamp).getTime();
  if (t >= lastAt) return lastAt;
  return lastAt - Math.ceil((lastAt - t) / STEP_MS) * STEP_MS;
}
