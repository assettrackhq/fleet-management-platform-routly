import type { Prisma, PrismaClient } from '@prisma/client';
import type { NewTrip } from '../services/trip-detection/tripActivity.js';
import { TRIP_WHERE } from '../services/trips/tripShape.js';

export type Db = PrismaClient | Prisma.TransactionClient;

const ACTIVITY_KEYS: Record<string, string> = { startTime: 'begin', endTime: 'end' };
const DETAIL_KEYS = new Set([
  'tripType',
  'tripCategory',
  'purpose',
  'tags',
  'customerId',
  'projectId',
  'mileageRate',
  'startAddress',
  'endAddress',
  'driverOverridden',
  'autoClassified',
]);
const COLUMN_KEYS: Record<string, string> = {
  distance: 'distanceM',
  duration: 'durationS',
  maxSpeed: 'maxSpeedKmh',
  fuelUsed: 'fuelUsedL',
};

export type Json = Record<string, unknown>;
export interface Find {
  where?: Json;
  orderBy?: Json | Json[];
  take?: number;
  select?: unknown;
  include?: unknown;
}

export function where(input: Json | undefined): Prisma.ActivityWhereInput {
  const out: Json = { ...TRIP_WHERE };
  for (const [key, value] of Object.entries(input ?? {})) {
    if (key === 'vehicleId_startTime') {
      const pair = value as { vehicleId: string; startTime: Date };
      out.vehicleId = pair.vehicleId;
      out.begin = pair.startTime;
    } else if (key === 'distance') out.distanceM = scale(value, 1000);
    else if (key in COLUMN_KEYS) out[COLUMN_KEYS[key]] = value;
    else if (key in ACTIVITY_KEYS) out[ACTIVITY_KEYS[key]] = value;
    else if (DETAIL_KEYS.has(key)) out.tripDetail = { ...(out.tripDetail as Json), [key]: value };
    else if (key === 'AND' || key === 'OR' || key === 'NOT')
      out[key] = Array.isArray(value) ? value.map((v) => where(v as Json)) : where(value as Json);
    else out[key] = value;
  }
  return out as Prisma.ActivityWhereInput;
}

function scale(value: unknown, by: number): unknown {
  if (typeof value === 'number') return value * by;
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, typeof v === 'number' ? v * by : v])
    );
  return value;
}

export function orderBy(input: Json | Json[] | undefined) {
  if (!input) return undefined;
  const rename = (item: Json) =>
    Object.fromEntries(
      Object.entries(item).map(([key, value]) => [
        COLUMN_KEYS[key] ?? ACTIVITY_KEYS[key] ?? key,
        value,
      ])
    );
  return (Array.isArray(input) ? input : [input]).map(
    rename
  ) as Prisma.ActivityOrderByWithRelationInput[];
}

export type ActivityRow = Prisma.ActivityGetPayload<{ include: typeof INCLUDE }>;

export const INCLUDE = {
  tripDetail: true,
  expenses: true,
  _count: { select: { expenses: true } },
  Vehicle: true,
  Driver: true,
} satisfies Prisma.ActivityInclude;

export function facts(data: Json): NewTrip {
  return {
    distance: 0,
    duration: 0,
    maxSpeed: 0,
    avgSpeed: 0,
    fuelUsed: null,
    startLat: null,
    startLon: null,
    endLat: null,
    endLon: null,
    ...data,
  } as unknown as NewTrip;
}

/** A `select` keeps the keys it names, as the delegate this stands in for did. */
export function pick<T extends Json>(row: T, select: unknown): T {
  if (!select || typeof select !== 'object') return row;
  return Object.fromEntries(
    Object.entries(select as Json)
      .filter(([, wanted]) => wanted)
      .map(([key]) => [key, row[key]])
  ) as T;
}
