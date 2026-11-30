import type { Prisma } from '@prisma/client';
import { AuditAction } from '../../lib/logger/audit.js';
import type { Event } from '../../types/index.js';
import { tripFuelUsed } from '../ingest/tripFuel.js';
import type { FlatTrip } from '../trips/tripShape.js';

export type Tx = Prisma.TransactionClient;

/** The figures detection owns on a trip row; everything else a person owns. */
export interface TripFigures {
  startTime: Date;
  endTime: Date;
  distance: number;
  duration: number;
  maxSpeed: number;
  avgSpeed: number;
  fuelUsed: number | null;
  startLat: number | null;
  startLon: number | null;
  endLat: number | null;
  endLon: number | null;
  ecoScore: number | null;
  ecoBreakdown: unknown;
  route: unknown;
  extra: Record<string, unknown>;
}

/** What the detector noted about how a trip ended, kept with it for webhook payloads. */
export function tripExtra(data: Record<string, unknown>): Record<string, unknown> {
  return {
    endReason: data.endReason,
    avgMovingSpeed: data.avgMovingSpeed,
    pointCount: data.pointCount,
    privateUse: data.privateUse,
    ecoLevel: data.ecoLevel,
  };
}

/** The trip a TRIP_END describes, identified by vehicle and start time. */
export function tripOf(end: Event): TripFigures {
  const data = (end.data ?? {}) as Record<string, unknown>;
  const endTime = end.timestamp;
  const startTime = data.startTimestamp
    ? new Date(data.startTimestamp as string)
    : new Date(endTime.getTime() - ((data.duration as number) || 0) * 1000);
  return {
    startTime,
    endTime,
    distance: (data.distance as number) || 0,
    duration: Math.max(0, Math.round((endTime.getTime() - startTime.getTime()) / 1000)),
    maxSpeed: (data.maxSpeed as number) || 0,
    avgSpeed: (data.avgSpeed as number) || 0,
    fuelUsed: tripFuelUsed(end),
    startLat: end.lat ?? null,
    startLon: end.lon ?? null,
    endLat: (data.endLat as number | null) ?? null,
    endLon: (data.endLon as number | null) ?? null,
    ecoScore: end.ecoScore ?? null,
    ecoBreakdown: end.ecoBreakdown ?? null,
    route: data.route,
    extra: tripExtra(data),
  };
}

/** What a stored trip carries that matching and carrying over read. */
export const STORED_TRIP_INCLUDE = {
  tripDetail: true,
  _count: { select: { expenses: true } },
} satisfies Prisma.ActivityInclude;

export type StoredTrip = FlatTrip<
  Prisma.ActivityGetPayload<{ include: typeof STORED_TRIP_INCLUDE }>
> & {
  /** Notes on the trip in the record timeline (RecordNote), counted apart. */
  recordNotes: number;
};

/** A person chose this type; an automatic or absent one is detection's to redo. */
export const manualType = (trip: StoredTrip) =>
  trip.tripType !== 'UNCLASSIFIED' && !trip.autoClassified;

/** Somebody entered something on it: deleting it would delete their work. */
export function annotated(trip: StoredTrip): boolean {
  return (
    trip._count.TripExpense > 0 ||
    trip.recordNotes > 0 ||
    trip.purpose !== null ||
    trip.tags.length > 0 ||
    trip.customerId !== null ||
    trip.projectId !== null ||
    trip.tripCategory !== null ||
    trip.mileageRate !== null ||
    // Set or cleared through the driver override; a driver ingest resolved is
    // detection's own and goes with the trip.
    trip.driverOverridden ||
    manualType(trip)
  );
}

/** One line in the trip's own history, so a change made by a recalculation is visible there. */
export function recordOnTrip(
  tx: Tx,
  audit: { organizationId: string; actorId: string | null },
  tripId: string,
  reason: string,
  changes?: { before: Record<string, unknown>; after: Record<string, unknown> }
) {
  return tx.auditLog.create({
    data: {
      organizationId: audit.organizationId,
      action: AuditAction.TRIP_RECALCULATED,
      actorId: audit.actorId,
      targetType: 'trip',
      targetId: tripId,
      result: 'success',
      reason,
      ...(changes ? { changes: changes as Prisma.InputJsonValue } : {}),
    },
  });
}
