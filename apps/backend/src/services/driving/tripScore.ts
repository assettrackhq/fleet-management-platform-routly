/**
 * Per-trip Driving Score.
 *
 * A trip's score uses the same formula as everything else, with D being the
 * trip's own mileage: violations whose `begin` falls inside the trip window
 * cost against the trip's distance (or duration). The trip's driver owns the
 * mileage; each violation keeps the driver it was recorded under — a
 * mid-trip driver change is a known inaccuracy of this attribution, not
 * something this layer papers over.
 *
 * Two shapes: one trip (the trip card), and one page of trips (the list
 * column). The page resolves the profile once and reads all windows in a
 * single Activity query, so the list column does not N+1.
 */

import type { PrismaClient } from '@prisma/client';
import { criterionCells, levelFor, type ScoreOptions, scoreObject } from './score.js';

export interface TripScoreInput {
  id: string;
  vehicleId: string;
  startTime: Date;
  endTime: Date;
  distanceKm: number;
  durationSec: number;
}

export interface TripScore {
  tripId: string;
  distanceKm: number;
  durationSec: number;
  violations: number;
  cost: number;
  score: number | null;
  level: string | null;
  criteria: Record<string, { count: number; amount: number; cost: number }>;
}

interface WindowViolation {
  tripId: string;
  type: string;
  weight: number;
  distanceKm: number;
  durationSec: number;
}

function toScore(
  tripId: string,
  input: TripScoreInput,
  violations: WindowViolation[],
  opts: ScoreOptions
): TripScore {
  const scored = scoreObject(
    [{ distanceKm: input.distanceKm, durationSec: input.durationSec }],
    violations,
    opts
  );
  const criteria = criterionCells(violations, opts);
  return {
    tripId,
    distanceKm: input.distanceKm,
    durationSec: input.durationSec,
    violations: violations.length,
    cost: scored.cost,
    score: scored.score,
    level: levelFor(scored.score, opts.bands),
    criteria,
  };
}

function violationOf(row: { type: string; metrics: unknown }): Omit<WindowViolation, 'tripId'> {
  const m = (row.metrics ?? {}) as Record<string, unknown>;
  const num = (value: unknown): number => {
    const n = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(n) ? n : 0;
  };
  return {
    type: row.type,
    weight: num(m.weight),
    distanceKm: Math.max(0, num(m.distance)),
    durationSec: Math.max(0, num(m.duration)),
  };
}

/**
 * Score one page of trips. Trips outside every window group simply get no
 * entry — the caller renders "no score" rather than a zero.
 */
export async function scoreTripPage(
  prisma: PrismaClient,
  trips: TripScoreInput[],
  criteria: string[],
  opts: ScoreOptions
): Promise<Map<string, TripScore>> {
  const result = new Map<string, TripScore>();
  if (trips.length === 0 || criteria.length === 0) return result;

  const rows = await prisma.activity.findMany({
    where: {
      OR: trips.map((t) => ({
        vehicleId: t.vehicleId,
        type: { in: criteria },
        begin: { gte: t.startTime, lte: t.endTime },
      })),
    },
    select: { vehicleId: true, type: true, begin: true, metrics: true },
  });

  const byTrip = new Map<string, WindowViolation[]>();
  for (const row of rows) {
    // Unweighted: closed before scoring was switched on, not a violation.
    if ((row.metrics as Record<string, unknown> | null)?.weight == null) continue;
    // A violation belongs to the trips whose window contains its begin; with
    // one vehicle's non-overlapping trips that is exactly one trip.
    for (const t of trips) {
      if (row.vehicleId === t.vehicleId && row.begin >= t.startTime && row.begin <= t.endTime) {
        const list = byTrip.get(t.id) ?? [];
        list.push({ tripId: t.id, ...violationOf(row) });
        byTrip.set(t.id, list);
        break;
      }
    }
  }

  for (const t of trips) {
    result.set(t.id, toScore(t.id, t, byTrip.get(t.id) ?? [], opts));
  }
  return result;
}
