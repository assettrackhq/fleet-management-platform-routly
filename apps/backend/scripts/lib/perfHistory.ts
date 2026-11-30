import { delivery } from './perfDelivery.js';
import { freshId, type PerfVehicle, perfId } from './perfFleet.js';
import type { Rng } from './perfRng.js';
import { EVENT_TYPES, PERF } from './perfShape.js';
import type { Sink } from './perfSink.js';
import { telemetry } from './perfTelemetry.js';
import { DAY, MINUTE } from './perfTime.js';

const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
const ACTIONS = ['vehicle.update', 'driver.create', 'geofence.update', 'report.run', 'login'];

/** Every row that grows with time, for every vehicle and day. */
export async function seedHistory(sink: Sink, rng: Rng, fleet: PerfVehicle[], anchor: Date) {
  const first = anchor.getTime() - PERF.days * DAY;
  let n = 0;

  for (const vehicle of fleet) {
    for (let day = 0; day < PERF.days; day++) {
      const dayStart = first + day * DAY;
      await trips(sink, rng, vehicle, dayStart);
      const source = await events(sink, rng, vehicle, dayStart);
      if (rng.chance(PERF.alertRate)) await alert(sink, rng, vehicle, source, dayStart, n++);
      await delivery(sink, rng, vehicle, source);
      if (rng.chance(PERF.maintenanceRate)) await maintenance(sink, rng, vehicle, dayStart);
    }
    if (vehicle.ident) await telemetry(sink, rng, vehicle.ident, first);
  }

  for (let o = 0; o < PERF.orgs; o++) {
    for (let a = 0; a < PERF.auditPerOrg; a++) {
      await sink.add('auditLog', {
        organizationId: perfId('org', o),
        action: rng.pick(ACTIONS),
        actorId: perfId('user', o, 0),
        targetType: 'vehicle',
        targetId: perfId('veh', o * PERF.vehiclesPerOrg + rng.int(0, PERF.vehiclesPerOrg - 1)),
        result: 'success',
        createdAt: new Date(first + rng.int(0, PERF.days * DAY)),
      });
    }
  }
}

async function trips(sink: Sink, rng: Rng, v: PerfVehicle, dayStart: number) {
  for (let i = 0; i < PERF.tripsPerVehicleDay; i++) {
    const begin = dayStart + i * 5 * 60 * MINUTE + rng.int(0, 60) * MINUTE;
    const minutes = rng.int(20, 120);
    const end = begin + minutes * MINUTE;
    const distance = Math.round(rng.float(5, 150) * 10) / 10;
    const metrics = { distance, duration: minutes * 60, maxSpeed: rng.int(50, 130) };
    const id = freshId();
    await sink.add('activity', {
      id,
      organizationId: v.organizationId,
      vehicleId: v.id,
      driverId: v.driverId,
      type: 'trip',
      begin: new Date(begin),
      end: new Date(end),
      distanceM: Math.round(distance * 1000),
      durationS: minutes * 60,
      maxSpeedKmh: metrics.maxSpeed,
      metrics,
    });
    await sink.add('tripDetail', { organizationId: v.organizationId, activityId: id });
  }
  for (let i = 0; i < PERF.stopsPerVehicleDay; i++) {
    const begin = dayStart + (i * 5 + 3) * 60 * MINUTE + rng.int(0, 30) * MINUTE;
    await sink.add('activity', {
      organizationId: v.organizationId,
      vehicleId: v.id,
      type: 'stop',
      begin: new Date(begin),
      end: new Date(begin + rng.int(5, 90) * MINUTE),
      metrics: { duration: rng.int(300, 5400) },
    });
  }
}

/** The day's first event, which the day's alert is raised from. */
interface Source {
  id: string;
  timestamp: Date;
}

async function events(sink: Sink, rng: Rng, v: PerfVehicle, dayStart: number): Promise<Source> {
  let first: Source | undefined;
  for (let i = 0; i < PERF.eventsPerVehicleDay; i++) {
    const type = rng.pick(EVENT_TYPES);
    const litres =
      type === 'FUEL_FILL' ? rng.int(20, 200) : type === 'FUEL_DRAIN' ? rng.int(5, 60) : null;
    const data =
      type === 'FUEL_FILL'
        ? { fillAmount: litres }
        : type === 'FUEL_DRAIN'
          ? { drainAmount: litres, drainType: rng.pick(['sudden', 'gradual']) }
          : {};
    const timestamp = new Date(dayStart + rng.int(0, DAY - 1));
    const id = freshId();
    first ??= { id, timestamp };
    await sink.add('event', {
      id,
      organizationId: v.organizationId,
      vehicleId: v.id,
      type,
      timestamp,
      lat: rng.float(50, 54),
      lon: rng.float(16, 24),
      value: litres,
      data,
    });
  }
  return first as Source;
}

async function maintenance(sink: Sink, rng: Rng, v: PerfVehicle, dayStart: number) {
  await sink.add('maintenanceRecord', {
    organizationId: v.organizationId,
    vehicleId: v.id,
    name: rng.pick(['Oil change', 'Brakes', 'Tyres', 'Inspection']),
    performedAt: new Date(dayStart + rng.int(0, DAY - 1)),
    odometerMeters: rng.chance(0.8) ? rng.int(1, 400_000) * 1000 : null,
    cost: rng.chance(0.8) ? rng.int(50, 2000) : null,
    vendor: rng.chance(0.6) ? rng.pick(['Alpha', 'Beta', 'Gamma']) : null,
  });
}

async function alert(
  sink: Sink,
  rng: Rng,
  v: PerfVehicle,
  source: Source,
  dayStart: number,
  n: number
) {
  const timestamp = new Date(dayStart + rng.int(0, DAY - 1));
  const type = rng.pick(['HARSH_BRAKING', 'SPEEDING', 'GEOFENCE_EXIT']);
  const severity = rng.pick(SEVERITIES);
  await sink.add('alert', {
    organizationId: v.organizationId,
    vehicleId: v.id,
    eventId: source.id,
    eventOccurredAt: source.timestamp,
    type,
    severity,
    title: type,
    message: `${type} on ${v.id}`,
    status: rng.pick(['NEW', 'ACKNOWLEDGED', 'RESOLVED']),
    dedupeKey: `${PERF.prefix}-dedupe-${n}`,
    dedupeUntil: new Date(timestamp.getTime() + 15 * MINUTE),
    timestamp,
  });
  await sink.add('notification', {
    userId: rng.pick(v.userIds),
    type,
    title: type,
    message: `${type} on ${v.id}`,
    severity: severity === 'CRITICAL' ? 'CRITICAL' : severity === 'LOW' ? 'INFO' : 'WARNING',
    organizationId: v.organizationId,
    vehicleId: v.id,
    eventId: source.id,
    eventOccurredAt: source.timestamp,
    isRead: rng.chance(0.6),
    createdAt: timestamp,
  });
}
