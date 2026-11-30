import { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import type { Event } from '../../types/index.js';
import { createTripsSkippingDuplicates } from '../trip-detection/tripActivity.js';
import { loadTripEnds } from '../trips/tripEnd.js';
import { enqueueWebhookDeliveries } from '../webhooks/dispatch.js';
import { deviceIdsFor, vehicleFacts } from './batchContext.js';
import { prepareTripData } from './eventChildren.js';
import { eventColumns } from './eventColumns.js';
import { dispatchSavedEvents } from './eventDispatch.js';
import { eventNaturalKey } from './eventId.js';
import { logBusinessEvents } from './eventLogging.js';

/**
 * What the detector says about a trip is the trip's `activity`, not a pair of
 * event rows: the calculators still emit these two occurrences, because the eco
 * score is built from them, but they are not stored.
 */
const isTripOccurrence = (event: Event) => event.type === 'TRIP_START' || event.type === 'TRIP_END';

export async function saveEvents(fastify: FastifyInstance, allEvents: Event[]): Promise<void> {
  if (allEvents.length === 0) return;
  const events = allEvents.filter((e) => !isTripOccurrence(e));
  const vehicles = await vehicleFacts(
    fastify.prisma,
    allEvents.map((e) => e.vehicleId)
  );
  const orgByVehicle = new Map([...vehicles].map(([id, v]) => [id, v.organizationId]));
  const eventByKey = new Map(
    events.map((event) => [JSON.stringify(eventNaturalKey(event)), event])
  );
  const deviceIds = await deviceIdsFor(
    fastify.prisma,
    events.map((e) => ({ vehicleId: e.vehicleId, at: e.timestamp }))
  );
  const eventData = events.map((e, index) => ({
    ...eventNaturalKey(e),
    ...eventColumns(e),
    deviceId: deviceIds[index],
    organizationId: orgByVehicle.get(e.vehicleId)!,
    endTimestamp: e.endTimestamp ?? null,
    lat: e.lat ?? null,
    lon: e.lon ?? null,
    data: (e.data ?? {}) as Prisma.InputJsonValue,
    ecoScore: e.ecoScore ?? null,
    ecoBreakdown:
      e.ecoBreakdown == null ? Prisma.DbNull : (e.ecoBreakdown as unknown as Prisma.InputJsonValue),
  }));
  const trips = await prepareTripData(
    fastify,
    allEvents
      .filter((e) => e.type === 'TRIP_END')
      .map((e) => ({ ...e, organizationId: orgByVehicle.get(e.vehicleId)! }))
  );
  const { newEvents, closedTrips, queued } = await fastify.prisma.$transaction(async (tx) => {
    // ON CONFLICT uses the natural unique key; only the winning insert emits side effects.
    const inserted = await tx.event.createManyAndReturn({ data: eventData, skipDuplicates: true });
    const saved = inserted.map((row) => ({
      ...eventByKey.get(
        JSON.stringify({
          vehicleId: row.vehicleId,
          type: row.type,
          timestamp: row.timestamp,
          dedupeKey: row.dedupeKey,
        })
      )!,
      id: row.id,
      organizationId: row.organizationId,
    }));
    // A redelivered batch finds its trips already there and closes nothing new.
    const created = await createTripsSkippingDuplicates(tx, trips);
    const closed = await loadTripEnds(tx, created);
    // The outbox: a delivery is written in the transaction of the event it
    // announces, so an event that is stored is a delivery that will be sent.
    const queued = await enqueueWebhookDeliveries(
      tx,
      [
        ...saved.map((e) => ({ ...e, source: 'event' as const })),
        ...closed.map((e) => ({ ...e, source: 'activity' as const })),
      ].map((e) => ({
        id: e.id,
        source: e.source,
        vehicleId: e.vehicleId,
        type: e.type,
        timestamp: e.timestamp,
        data: (e.data ?? {}) as Record<string, unknown>,
      }))
    );
    return { newEvents: saved, closedTrips: closed, queued };
  });
  if (!newEvents.length && !closedTrips.length) return;
  await logBusinessEvents(fastify, [...newEvents, ...closedTrips]);
  if (closedTrips.length) fastify.geocoding?.trigger();
  await dispatchSavedEvents(fastify, [...newEvents, ...closedTrips], queued);
}
