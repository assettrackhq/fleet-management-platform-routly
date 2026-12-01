import { parseTelemetryTimestamp } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import type { DeviceActivity } from 'fleet-telematics-engine';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';

/**
 * What the fleet's telemetry is actually doing, as opposed to what the fleet
 * list says exists.
 *
 * Which trackers report, which of them have no vehicle, which vehicles are
 * silent, how far behind each one is. The numbers are all present — ClickHouse
 * holds the telemetry, Postgres holds the fleet — and nothing else joins them.
 *
 * The join is deliberately done in the application rather than by shipping a
 * vehicle list into ClickHouse: the fleet is hundreds of rows, the telemetry is
 * millions, and grouping the big side once is cheaper than filtering it by an
 * ever-growing IN list.
 */

export interface FleetHealth {
  /** Reporting devices with no Vehicle row: stored, never calculated. */
  unclaimed: DeviceActivity[];
  /** Vehicles with an ident that has sent nothing in the window. */
  silent: Array<{ id: string; name: string; ident: string | null }>;
  /** Registered vehicles, worst freshness first. */
  freshness: Array<{
    id: string;
    name: string;
    ident: string;
    lastSeen: string;
    secondsSince: number;
    messages: number;
  }>;
  window: { days: number; since: string };
}

export async function getFleetHealth(
  fastify: FastifyInstance,
  organizationId: string,
  days: number
): Promise<FleetHealth> {
  const [vehicles, registered] = await Promise.all([
    fastify.prisma.vehicle
      .findMany({
        where: { archivedAt: null, organizationId },
        select: { ...currentDeviceOf(deviceIdentitySelect.select), id: true, name: true },
      })
      .then((rows) => rows.map(withDeviceIdentity)),
    fastify.prisma.device
      .findMany({ where: { ident: { not: null } }, select: { ident: true } })
      .then((rows) => rows.map((row) => row.ident as string)),
  ]);

  const claimed = vehicles.map((vehicle) => vehicle.ident).filter(Boolean) as string[];
  // The store narrows both lists, so neither carries an ident the page throws
  // away: this organisation's own devices, and those nobody has registered.
  const [owned, unclaimed] = await Promise.all([
    fastify.telemetry.getDeviceActivity(days, { idents: claimed }),
    fastify.telemetry.getDeviceActivity(days, { excluding: registered }),
  ]);
  const byIdent = new Map(owned.map((row) => [row.ident, row]));

  const now = Date.now();
  const freshness = vehicles
    .filter((vehicle) => vehicle.ident && byIdent.has(vehicle.ident))
    .map((vehicle) => {
      const row = byIdent.get(vehicle.ident as string) as DeviceActivity;
      const lastSeen = parseTelemetryTimestamp(row.lastSeen);
      if (!lastSeen) throw new RangeError(`Invalid telemetry timestamp: ${row.lastSeen}`);
      return {
        id: vehicle.id,
        name: vehicle.name,
        ident: vehicle.ident as string,
        lastSeen: lastSeen.toISOString(),
        secondsSince: Math.max(0, Math.round((now - lastSeen.getTime()) / 1000)),
        messages: row.messages,
      };
    })
    .sort((a, b) => b.secondsSince - a.secondsSince);

  return {
    unclaimed,
    silent: vehicles
      .filter((vehicle) => !vehicle.ident || !byIdent.has(vehicle.ident))
      .map((vehicle) => ({ id: vehicle.id, name: vehicle.name, ident: vehicle.ident })),
    freshness,
    window: { days, since: new Date(now - days * 86_400_000).toISOString() },
  };
}
