import { randomBytes } from 'node:crypto';
import type { Rng } from './perfRng.js';
import { PERF } from './perfShape.js';
import type { Sink } from './perfSink.js';

export interface PerfVehicle {
  id: string;
  organizationId: string;
  driverId: string;
  ident: string | null;
  userIds: string[];
  /** The organisation's one webhook subscription, which the history delivers to. */
  subscriptionId: string;
}

const fixtureIds = new Map<string, string>();

/** A UUIDv7 that carries time, not fixture content; not remembered, for rows nobody refers back to. */
export function freshId(): string {
  const bytes = randomBytes(16);
  bytes.writeUIntBE(Date.now(), 0, 6);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Allocate each fixture reference once; its UUIDv7 carries time, not fixture content. */
export function perfId(kind: string, ...parts: number[]): string {
  const key = `${kind}:${parts.join(':')}`;
  const existing = fixtureIds.get(key);
  if (existing) return existing;
  const id = freshId();
  fixtureIds.set(key, id);
  return id;
}

/** Organisations, users, groups, drivers, vehicles and the devices of the telemetry subset. */
export async function seedFleet(sink: Sink, rng: Rng): Promise<PerfVehicle[]> {
  const vehicles: PerfVehicle[] = [];

  for (let o = 0; o < PERF.orgs; o++) {
    const organizationId = perfId('org', o);
    await sink.add('organization', {
      id: organizationId,
      name: `Perf organisation ${o}`,
      slug: `${PERF.prefix}-${o}`,
    });
    for (let u = 0; u < PERF.usersPerOrg; u++) {
      await sink.add('user', {
        id: perfId('user', o, u),
        organizationId,
        email: `${PERF.prefix}-${o}-${u}@example.test`,
        name: `Perf user ${o}-${u}`,
        role: u === 0 ? 'ADMIN' : 'USER',
      });
    }
    for (let g = 0; g < PERF.groupsPerOrg; g++) {
      await sink.add('group', { id: perfId('group', o, g), organizationId, name: `Group ${g}` });
    }
    await sink.add('webhookSubscription', {
      id: perfId('webhook', o),
      organizationId,
      url: `https://hooks.example.test/${PERF.prefix}-${o}`,
      secret: `${PERF.prefix}-secret-${o}`,
    });
    for (let d = 0; d < PERF.driversPerOrg; d++) {
      await sink.add('driver', {
        id: perfId('driver', o, d),
        organizationId,
        name: `Driver ${o}-${d}`,
        driverKey: `${o}${d}`,
      });
    }
  }
  await sink.finish();

  for (let o = 0; o < PERF.orgs; o++) {
    for (let v = 0; v < PERF.vehiclesPerOrg; v++) {
      const n = o * PERF.vehiclesPerOrg + v;
      const organizationId = perfId('org', o);
      const vehicle: PerfVehicle = {
        id: perfId('veh', n),
        organizationId,
        driverId: perfId('driver', o, v % PERF.driversPerOrg),
        ident: n % PERF.telemetryEveryNth === 0 ? `${PERF.prefix}-ident-${n}` : null,
        userIds: Array.from({ length: PERF.usersPerOrg }, (_, u) => perfId('user', o, u)),
        subscriptionId: perfId('webhook', o),
      };
      await sink.add('vehicle', {
        id: vehicle.id,
        organizationId,
        name: `Vehicle ${n}`,
        plateNumber: `PF ${String(n).padStart(5, '0')}`,
        groupId: perfId('group', o, rng.int(0, PERF.groupsPerOrg - 1)),
      });
      // A driver drives one vehicle at a time: the rest keep a trip driver only.
      if (v < PERF.driversPerOrg) {
        await sink.add('driverAssignment', {
          organizationId,
          vehicleId: vehicle.id,
          driverId: vehicle.driverId,
          beganAt: new Date(0),
          source: 'MANUAL',
        });
      }
      vehicles.push(vehicle);
    }
  }
  await sink.finish();

  for (const [n, vehicle] of vehicles.entries()) {
    if (!vehicle.ident) continue;
    await sink.add('device', {
      id: perfId('dev', n),
      organizationId: vehicle.organizationId,
      ident: vehicle.ident,
    });
  }
  await sink.finish();

  // A tracker feeds its vehicle from the beginning of time, as a first install does.
  for (const [n, vehicle] of vehicles.entries()) {
    if (!vehicle.ident) continue;
    await sink.add('deviceAssignment', {
      organizationId: vehicle.organizationId,
      deviceId: perfId('dev', n),
      vehicleId: vehicle.id,
      beganAt: new Date(0),
    });
  }
  return vehicles;
}
