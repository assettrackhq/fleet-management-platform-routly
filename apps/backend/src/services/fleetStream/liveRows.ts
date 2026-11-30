import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { currentDeviceOf } from '../devices/identity.js';
import { currentDriverOf, withCurrentDriver } from '../drivers/currentDriver.js';
import { getCurrentDrivers } from '../drivers/currentDrivers.js';
import { channelConfigsByVehicle } from '../ingest/deviceIndex.js';
import { PlaceNameService } from '../places/PlaceNameService.js';
import { getOfflineThresholdMinutes } from '../settings.js';
import { computeVehicleStatus, getOfflineThresholdMs } from '../vehicleStatus.js';
import {
  assembleActiveStates,
  loadOpenStates,
  loadStateDisplays,
  primaryStateOf,
  type StateDisplay,
} from './activeStates/index.js';
import { getLatestEventByVehicle } from './latestEvents.js';
import { readSensors } from './sensors.js';
import { loadLastClosedEnds, needsLastClosedEnd, resolveStatusSince } from './statusSince.js';

/**
 * One live row per vehicle, the single assembly behind both `GET /v1/fleet/live`
 * and the `/v1/fleet/stream` socket.
 *
 * The socket once built its rows with a copy of this code, and when the
 * snapshot grew `activeStates`/`primaryState` the copy did not — every delivery
 * failed its own schema check and the socket went silent. One function, so a
 * field added to the snapshot reaches the stream with it.
 */

/** The vehicle columns a live row reads. */
export const LIVE_VEHICLE_SELECT = {
  id: true,
  name: true,
  plateNumber: true,
  ...currentDeviceOf({ ident: true }),
  assetClass: true,
  speedLimit: true,
  fuelTankVolume: true,
  group: { select: { id: true, name: true } },
  ...currentDriverOf({ id: true, name: true }),
} satisfies Prisma.VehicleSelect;

export type LiveVehicleRecord = Prisma.VehicleGetPayload<{ select: typeof LIVE_VEHICLE_SELECT }>;

/** The tracker the unit has now: its open assignment's. */
const identOf = (vehicle: LiveVehicleRecord) => vehicle.deviceAssignments[0]?.device.ident;

/** What every row of one organisation shares: read once per request. */
export interface LiveContext {
  offlineThresholdMs: number;
  displays: Map<string, StateDisplay>;
}

export async function loadLiveContext(
  fastify: FastifyInstance,
  organizationId: string
): Promise<LiveContext> {
  const [offlineThresholdMinutes, displays] = await Promise.all([
    getOfflineThresholdMinutes(fastify, organizationId),
    loadStateDisplays(fastify.prisma, organizationId),
  ]);
  return { offlineThresholdMs: getOfflineThresholdMs(offlineThresholdMinutes), displays };
}

type OpenStatesByVehicle = Map<string, Array<{ type: string; begin: Date }>>;

/**
 * Rows for already-loaded vehicles, in their order, plus the open intervals
 * they were assembled from (the snapshot's `state=` filter reads those).
 */
export async function assembleLiveRows(
  fastify: FastifyInstance,
  organizationId: string,
  vehicles: LiveVehicleRecord[],
  context: LiveContext
) {
  const ids = vehicles.map((v) => v.id);
  const idents = vehicles.map(identOf).filter((i): i is string => Boolean(i));
  const [positionsByIdent, eventsByVehicle, currentDrivers, openStates, channels] =
    await Promise.all([
      fastify.telemetry.getLatestPositionsByIdentBulk(idents),
      getLatestEventByVehicle(fastify.prisma, ids),
      getCurrentDrivers(fastify.prisma, ids),
      loadOpenStates(fastify.prisma, ids),
      // A unit's sensors, as ingest resolved them (#110); cached with the index.
      channelConfigsByVehicle(fastify),
    ]);
  const openByVehicle: OpenStatesByVehicle = new Map();
  for (const row of openStates) {
    const list = openByVehicle.get(row.vehicleId) ?? [];
    list.push({ type: row.type, begin: row.begin });
    openByVehicle.set(row.vehicleId, list);
  }

  const positionOf = (vehicle: LiveVehicleRecord) =>
    positionsByIdent.get(identOf(vehicle) ?? '') ?? null;

  const statuses = vehicles.map((vehicle) =>
    computeVehicleStatus(positionOf(vehicle), {
      offlineThresholdMs: context.offlineThresholdMs,
      assetClass: vehicle.assetClass,
    })
  );
  const parkedWithoutOpen = vehicles
    .filter((vehicle, index) =>
      needsLastClosedEnd(statuses[index] ?? 'offline', openByVehicle.get(vehicle.id) ?? [])
    )
    .map((vehicle) => vehicle.id);

  // A geofence name where the fleet has named the place, the geocoded
  // address otherwise. Resolved here so the table, the card and the map
  // cannot disagree about what to call the same coordinates.
  const [places, lastClosedEnds] = await Promise.all([
    new PlaceNameService(fastify).resolveMany(
      organizationId,
      vehicles.map((vehicle) => {
        const position = positionOf(vehicle);
        return position ? { lat: position.lat, lon: position.lon } : null;
      })
    ),
    loadLastClosedEnds(fastify.prisma, parkedWithoutOpen),
  ]);

  const rows = vehicles.map((vehicle, index) => {
    const position = positionOf(vehicle);
    const status = statuses[index] ?? 'offline';
    const open = openByVehicle.get(vehicle.id) ?? [];
    const lastEvent = eventsByVehicle.get(vehicle.id) ?? null;
    const activeStates = assembleActiveStates({
      status,
      statusSince: resolveStatusSince(status, position?.timestamp ?? null, {
        open,
        lastClosedEnd: lastClosedEnds.get(vehicle.id),
      }),
      openStates: open,
      lastEvent: lastEvent ? { type: lastEvent.type, timestamp: lastEvent.timestamp } : null,
      displays: context.displays,
    });

    return {
      id: vehicle.id,
      name: vehicle.name,
      plateNumber: vehicle.plateNumber,
      group: vehicle.group,
      driver: withCurrentDriver(vehicle).driver,
      // The open assignment first — a key card never touches the static
      // pairing — the static default next, nothing when neither answers.
      currentDriver: currentDrivers.get(vehicle.id) ?? null,
      assetClass: vehicle.assetClass,
      status,
      lastSeen: position?.timestamp ?? null,
      position: position ? { lat: position.lat, lon: position.lon, course: position.course } : null,
      place: places[index],
      sensors: readSensors(position, channels.get(vehicle.id) ?? null, vehicle.assetClass),
      speedLimit: vehicle.speedLimit,
      fuelTankVolume: vehicle.fuelTankVolume,
      lastEvent,
      activeStates,
      primaryState: primaryStateOf(activeStates),
    };
  });

  return { rows, openByVehicle };
}
