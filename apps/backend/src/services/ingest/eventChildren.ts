import type { FastifyInstance } from 'fastify';
import type { Event } from '../../types/index.js';
import { currentDriverOf, withCurrentDriver } from '../drivers/currentDriver.js';
import { tripDriver, verifiedDrivers } from '../drivers/tripDriver.js';
import { tripExtra } from '../trip-detection/tripRows.js';
import { tripFuelUsed } from './tripFuel.js';

export async function prepareTripData(
  fastify: FastifyInstance,
  tripEndEvents: Array<Event & { organizationId: string }>
) {
  if (tripEndEvents.length === 0) return [];

  const vehicleIds = [...new Set(tripEndEvents.map((e) => e.vehicleId))];
  const vehicles = await fastify.prisma.vehicle
    .findMany({
      where: { id: { in: vehicleIds } },
      select: { id: true, organizationId: true, ...currentDriverOf({ id: true }) },
    })
    .then((rows) => rows.map(withCurrentDriver));
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));

  // Prefer the auto-identified active driver (from telemetry driver keys) when
  // present; otherwise fall back to the vehicle's current assigned driver.
  const activeDrivers = await fastify.stateManager.getActiveDriversBatch(vehicleIds);
  const verified = await verifiedDrivers(
    fastify.prisma,
    Array.from(activeDrivers.values(), (a) => a.driverId)
  );

  return tripEndEvents.map((event) => {
    const data = (event.data || {}) as Record<string, unknown>;

    // TRIP_END event.timestamp is the end time, startTimestamp is stored in data
    const endTime = event.timestamp;
    const startTime = data.startTimestamp
      ? new Date(data.startTimestamp as string)
      : new Date(endTime.getTime() - ((data.duration as number) || 0) * 1000);

    const durationSeconds = Math.max(
      0,
      Math.round((endTime.getTime() - startTime.getTime()) / 1000)
    );

    const startLat = event.lat ?? null;
    const startLon = event.lon ?? null;
    const endLat = (data.endLat as number | null) ?? null;
    const endLon = (data.endLon as number | null) ?? null;
    const driverId = tripDriver(
      activeDrivers.get(event.vehicleId)?.driverId,
      vehicleById.get(event.vehicleId),
      verified
    );

    return {
      organizationId: event.organizationId,
      vehicleId: event.vehicleId,
      driverId,
      startTime,
      endTime,
      distance: (data.distance as number) || 0,
      duration: durationSeconds,
      maxSpeed: (data.maxSpeed as number) || 0,
      avgSpeed: (data.avgSpeed as number) || 0,
      fuelUsed: tripFuelUsed(event),
      startLat,
      startLon,
      endLat,
      endLon,
      ecoScore: event.ecoScore ?? null,
      ecoBreakdown: event.ecoBreakdown ?? null,
      route: data.route,
      extra: tripExtra(data),
    };
  });
}
