import type { Prisma, TripType } from '@prisma/client';
import type { Tx } from './tripRows.js';

/**
 * The trip store (#488): a trip is an `activity` of kind `trip` the calculator
 * wrote, plus the `trip_detail` a person edits, one transaction at a time.
 *
 * Callers speak in the trip's own names (`startTime`, `distance` in km,
 * `duration` in seconds …); this is the one place that maps them onto columns.
 */

/** What detection measures; everything here is rewritten by a recalculation. */
interface TripFacts {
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
  ecoScore?: number | null;
  ecoBreakdown?: unknown;
  route?: unknown;
  /** What the detector said about how the trip ended; kept in `metrics` for the webhook payload. */
  extra?: Record<string, unknown>;
}

/** What a person (or the geocoder, or the classifier) says about a trip. */
interface TripEdits {
  driverId: string | null;
  purpose: string | null;
  tripType: TripType;
  tripCategory: string | null;
  driverOverridden: boolean;
  autoClassified: boolean;
  tags: string[];
  customerId: string | null;
  projectId: string | null;
  mileageRate: Prisma.Decimal | number | string | null;
  startAddress: string | null;
  endAddress: string | null;
}

const DETAIL_KEYS = [
  'purpose',
  'tripType',
  'tripCategory',
  'driverOverridden',
  'autoClassified',
  'tags',
  'customerId',
  'projectId',
  'mileageRate',
  'startAddress',
  'endAddress',
] as const satisfies readonly (keyof TripEdits)[];

/** The `activity` columns and `metrics` a set of measurements stands for. */
function activityFacts(facts: Partial<TripFacts>, metrics: Record<string, unknown>) {
  const next = { ...metrics, ...facts.extra };
  const put = (key: string, value: unknown) => {
    if (value !== undefined) next[key] = value;
  };
  put('distance', facts.distance);
  put('duration', facts.duration);
  put('maxSpeed', facts.maxSpeed);
  put('avgSpeed', facts.avgSpeed);
  put('fuelUsed', facts.fuelUsed);
  put('startLat', facts.startLat);
  put('startLon', facts.startLon);
  put('endLat', facts.endLat);
  put('endLon', facts.endLon);
  put('route', facts.route);
  if (facts.ecoScore !== undefined) {
    next.ecoScore = facts.ecoScore === null ? null : Number(facts.ecoScore);
  }
  if (facts.ecoBreakdown !== undefined) next.ecoBreakdown = facts.ecoBreakdown;
  const columns: Prisma.ActivityUncheckedUpdateInput = { metrics: next as Prisma.InputJsonObject };
  if (facts.startTime !== undefined) columns.begin = facts.startTime;
  if (facts.endTime !== undefined) columns.end = facts.endTime;
  if (facts.distance !== undefined) columns.distanceM = Math.round(facts.distance * 1000);
  if (facts.duration !== undefined) columns.durationS = facts.duration;
  if (facts.maxSpeed !== undefined) columns.maxSpeedKmh = facts.maxSpeed;
  if (facts.fuelUsed !== undefined) columns.fuelUsedL = facts.fuelUsed;
  if (facts.startLat !== undefined) columns.startLat = facts.startLat;
  if (facts.startLon !== undefined) columns.startLon = facts.startLon;
  if (facts.endLat !== undefined) columns.endLat = facts.endLat;
  if (facts.endLon !== undefined) columns.endLon = facts.endLon;
  return columns;
}

function detailOf(edits: Partial<TripEdits>) {
  const detail: Record<string, unknown> = {};
  for (const key of DETAIL_KEYS) if (edits[key] !== undefined) detail[key] = edits[key];
  return detail as Partial<
    Omit<Prisma.TripDetailUncheckedCreateInput, 'organizationId' | 'activityId'>
  >;
}

export interface NewTrip extends TripFacts, Partial<TripEdits> {
  organizationId: string;
  vehicleId: string;
  id?: string;
}

/** Writes a trip; returns the activity's id, which is the trip's. */
export async function createTrip(tx: Tx, trip: NewTrip): Promise<string> {
  const { organizationId, vehicleId, id, driverId, ...rest } = trip;
  const columns = activityFacts(rest, {});
  const activity = await tx.activity.create({
    data: {
      ...(id ? { id } : {}),
      organizationId,
      vehicleId,
      driverId: driverId ?? null,
      type: 'trip',
      begin: trip.startTime,
      end: trip.endTime,
      metrics: columns.metrics as Prisma.InputJsonObject,
      distanceM: columns.distanceM as number,
      durationS: columns.durationS as number,
      maxSpeedKmh: columns.maxSpeedKmh as number,
      fuelUsedL: columns.fuelUsedL as number | null,
      startLat: trip.startLat,
      startLon: trip.startLon,
      endLat: trip.endLat,
      endLon: trip.endLon,
    },
    select: { id: true },
  });
  await tx.tripDetail.create({
    data: { organizationId, activityId: activity.id, ...detailOf(rest) },
  });
  return activity.id;
}

/**
 * Writes trips that do not exist yet and skips the ones that do (a redelivered
 * batch). Returns the ids written.
 */
export async function createTripsSkippingDuplicates(tx: Tx, trips: NewTrip[]): Promise<string[]> {
  const created: string[] = [];
  for (const trip of trips) {
    const existing = await tx.activity.findFirst({
      where: { vehicleId: trip.vehicleId, type: 'trip', partition: '', begin: trip.startTime },
      select: { id: true },
    });
    if (existing) continue;
    created.push(await createTrip(tx, trip));
  }
  return created;
}

export type TripPatch = Partial<TripFacts & TripEdits>;

/** Changes some of a trip's measurements and/or its edits. `driverId` is the activity's. */
export async function updateTrip(tx: Tx, id: string, patch: TripPatch): Promise<void> {
  const { driverId, ...rest } = patch;
  const detail = detailOf(rest);
  const facts = rest as Partial<TripFacts>;
  const touchesActivity =
    driverId !== undefined ||
    Object.keys(rest).some((key) => !(DETAIL_KEYS as readonly string[]).includes(key));
  if (touchesActivity) {
    const current = await tx.activity.findUniqueOrThrow({
      where: { id },
      select: { metrics: true },
    });
    const columns = activityFacts(facts, (current.metrics ?? {}) as Record<string, unknown>);
    await tx.activity.update({
      where: { id },
      data: { ...columns, ...(driverId === undefined ? {} : { driverId }) },
    });
  }
  if (Object.keys(detail).length > 0) {
    await tx.tripDetail.update({ where: { activityId: id }, data: detail });
  }
}

export async function deleteTrips(tx: Tx, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await tx.activity.deleteMany({ where: { id: { in: ids }, type: 'trip' } });
}
