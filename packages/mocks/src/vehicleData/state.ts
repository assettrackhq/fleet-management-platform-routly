import type { VehicleResponse } from '../contractSupport';
import { fleetLive } from '../live';
import { planTrack } from '../planRoute';
import { kindOf, noise, STEP_MS, sampleAt, snapBack } from './model';

/**
 * `GET /v1/vehicles/:id/state` and the `device` of `GET /v1/vehicles/:id`.
 *
 * The demo signs in as an administrator, so `raw` and the SIM number are
 * always there; the API leaves them out for a plain USER.
 */

const CHANNEL_SOURCES: [key: string, unit: string | null, source: string][] = [
  ['speed', 'km/h', 'position.speed'],
  ['ignition', null, 'engine.ignition.status'],
  ['fuelLevel', 'L', 'can.fuel.volume'],
  ['mileage', 'km', 'vehicle.mileage'],
  ['externalVoltage', 'V', 'external.powersource.voltage'],
  ['batteryVoltage', 'V', 'battery.voltage'],
  ['gsmSignal', null, 'gsm.signal.level'],
  ['satellites', null, 'position.satellites'],
  ['hdop', null, 'position.hdop'],
  ['altitude', 'm', 'position.altitude'],
];

/** The sensors a fleet would have named in its mapping, per kind of vehicle. */
function mappedSensors(kind: ReturnType<typeof kindOf>) {
  const common = [{ key: 'doorOpen', unit: null, source: 'din2', digital: true }];
  if (kind === 'trailer') {
    return [...common, { key: 'axleLoad', unit: 'kg', source: 'ebs.axle.load', digital: false }];
  }
  const engine = [
    { key: 'engineRpm', unit: 'rpm', source: 'can.engine.rpm', digital: false },
    { key: 'coolantTemp', unit: '°C', source: 'can.engine.temperature', digital: false },
    ...common,
  ];
  return kind === 'reefer'
    ? [...engine, { key: 'reeferTemp', unit: '°C', source: 'temperature.1', digital: false }]
    : engine;
}

export function vehicleState(vehicle: VehicleResponse) {
  const lastAt = snapBack(vehicle, Date.now());
  const latest = lastAt === null ? null : sampleAt(vehicle, lastAt);
  const kind = kindOf(vehicle);
  const trailer = kind === 'trailer';
  const live = fleetLive().vehicles.find((row) => row.id === vehicle.id);
  const status = live?.status ?? 'offline';

  const channelValue: Record<string, number | boolean | null> = latest
    ? {
        speed: latest.speed,
        ignition: trailer ? null : latest.ignition,
        fuelLevel: latest.fuelLevel,
        mileage: latest.mileage,
        externalVoltage: latest.externalVoltage || null,
        batteryVoltage: latest.batteryVoltage,
        gsmSignal: latest.gsmSignal,
        satellites: latest.satellites,
        hdop: latest.hdop,
        altitude: latest.altitude,
      }
    : {};

  const channels = CHANNEL_SOURCES.filter(([key]) => channelValue[key] != null).map(
    ([key, unit, source]) => ({
      key,
      kind: 'channel' as const,
      value: channelValue[key] ?? null,
      unit,
      updatedAt: latest?.timestamp ?? null,
      source,
    })
  );

  // A door is reported on change, so its last word is older than the message:
  // the one place in the demo where a sensor's freshness differs from the rest.
  const doorAt =
    lastAt === null ? null : lastAt - (4 + Math.floor(noise(vehicle.id, 5) * 40)) * 2 * STEP_MS;
  const door = doorAt === null ? null : sampleAt(vehicle, doorAt);
  const mapped = latest
    ? mappedSensors(kind).map(({ key, unit, source, digital }) => {
        const from = key === 'doorOpen' ? door : latest;
        const value = from?.params[source];
        return {
          key,
          kind: 'mapped' as const,
          value: value === undefined ? null : digital ? value === 1 : value,
          unit,
          updatedAt: from?.timestamp ?? null,
          source,
        };
      })
    : [];

  // Offline since the last message; otherwise a deterministic while ago, as
  // the open trip or idle interval would say.
  const since =
    status === 'offline' || lastAt === null
      ? (latest?.timestamp ?? null)
      : new Date(lastAt - (6 + Math.floor(noise(vehicle.id, 6) * 80)) * 60_000).toISOString();

  return {
    vehicleId: vehicle.id,
    assetClass: vehicle.assetClass ?? 'POWERED',
    status,
    statusSince: since,
    lastSeen: latest?.timestamp ?? null,
    position: latest
      ? {
          lat: latest.lat,
          lon: latest.lon,
          course: latest.course,
          speed: latest.speed,
          altitude: latest.altitude,
          satellites: latest.satellites,
        }
      : null,
    place: live?.place ?? null,
    sensors: [...channels, ...mapped],
    raw: latest
      ? {
          timestamp: latest.timestamp,
          columns: {
            lat: latest.lat,
            lon: latest.lon,
            speed: latest.speed,
            course: latest.course,
            ignition: latest.ignition ? 1 : 0,
            fuel_level: latest.fuelLevel ?? 0,
            mileage: latest.mileage,
            altitude: latest.altitude,
            satellites: latest.satellites,
            hdop: latest.hdop,
            gsm_signal: latest.gsmSignal,
            battery_voltage: latest.batteryVoltage,
            external_voltage: latest.externalVoltage,
          },
          params: latest.params,
        }
      : null,
  };
}

const DEVICE_TYPE: Record<ReturnType<typeof kindOf>, string> = {
  truck: 'Teltonika FMC650',
  reefer: 'Teltonika FMC650',
  van: 'Teltonika FMC130',
  pickup: 'Teltonika FMB140',
  trailer: 'Teltonika TAT141',
};

export function vehicleDevice(vehicle: VehicleResponse) {
  const digits = (slot: number) =>
    String(Math.floor(noise(vehicle.id, slot) * 1000)).padStart(3, '0');
  return {
    type: DEVICE_TYPE[kindOf(vehicle)],
    protocol: 'teltonika',
    phone: `+48 5${digits(7).slice(1)} ${digits(8)} ${digits(9)}`,
  };
}

/**
 * `GET /v1/vehicles/:id/track` on the plan's route, at the speeds and the
 * ignition the message log has at the same instants, so the map and the
 * speed chart tell one trip. Null where the plan has no movement in the window.
 */
export function vehicleTrack(vehicle: VehicleResponse, window: { from?: string; to?: string }) {
  const track = planTrack(vehicle.id, window);
  if (!track) return null;
  const towed = kindOf(vehicle) === 'trailer';
  // Standing still the whole window: the log's ignition (an idle runs the
  // engine), never a speed that would move the marker off its spot.
  const still = track.points.every((point) => point.speed === 0);
  const points = track.points.map((point) => {
    const sample = sampleAt(vehicle, Date.parse(point.timestamp));
    if (!sample) return point;
    const ignition = sample.ignition && !towed ? 1 : 0;
    return { ...point, speed: still ? 0 : sample.speed, ignition };
  });
  return { ...track, points };
}
