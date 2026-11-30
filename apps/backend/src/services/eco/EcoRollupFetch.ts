/**
 * EcoRollupFetch
 *
 * Data-access layer for the eco rollups: reads the scored trips (activities of
 * kind `trip`, whose `metrics` carry the eco score and breakdown) from Postgres,
 * attributed to the trip's ACTUAL (auto-identified) driver — not the vehicle's
 * static assignment. Kept separate from the aggregation logic in
 * EcoRollupService to keep both files small.
 */

import type { Prisma, PrismaClient } from '@prisma/client';
import type { EcoBreakdown } from '../../types/ecodriving.js';
import { TRIP_WHERE } from '../trips/tripShape.js';

export interface EcoRollupFilter {
  organizationId: string;
  from: Date;
  to: Date;
  /**
   * Effective accessible vehicle ids. `null` = unrestricted (all org vehicles).
   * An empty array means "no access" — callers should short-circuit before this.
   */
  vehicleIds: string[] | null;
  driverIds?: string[];
}

/** A scored trip: the id is the trip's, the time is when it ended. */
export interface ScoredEvent {
  id: string;
  vehicleId: string;
  timestamp: Date;
  ecoScore: number;
  breakdown: EcoBreakdown | null;
  vehicleName: string | null;
  plateNumber: string | null;
  driverId: string | null;
  driverName: string | null;
}

/** Build the Prisma where-clause for scored trips in range + scope. */
function buildWhere(
  filter: EcoRollupFilter,
  driverIds: string[] | undefined
): Prisma.ActivityWhereInput {
  const where: Prisma.ActivityWhereInput = {
    ...TRIP_WHERE,
    end: { gte: filter.from, lte: filter.to },
    metrics: { path: ['ecoScore'], gte: 0 },
    organizationId: filter.organizationId,
  };
  if (filter.vehicleIds !== null) where.vehicleId = { in: filter.vehicleIds };
  // The driver is the trip's own (`activity.driver_id`), not the vehicle's
  // static assignment.
  if (driverIds && driverIds.length > 0) where.driverId = { in: driverIds };
  return where;
}

/** Fetch scored trips joined with vehicle and driver labels, newest first. */
export async function fetchScoredEvents(
  prisma: PrismaClient,
  filter: EcoRollupFilter,
  limit?: number
): Promise<ScoredEvent[]> {
  const rows = await prisma.activity.findMany({
    where: buildWhere(filter, filter.driverIds),
    select: {
      id: true,
      vehicleId: true,
      end: true,
      driverId: true,
      metrics: true,
      Vehicle: { select: { name: true, plateNumber: true } },
      Driver: { select: { name: true } },
    },
    orderBy: { end: 'desc' },
    ...(limit ? { take: limit } : {}),
  });

  return rows.map((r) => {
    const metrics = (r.metrics ?? {}) as Record<string, unknown>;
    return {
      id: r.id,
      vehicleId: r.vehicleId,
      timestamp: r.end as Date,
      ecoScore: Number(metrics.ecoScore),
      breakdown: (metrics.ecoBreakdown as EcoBreakdown | null | undefined) ?? null,
      vehicleName: r.Vehicle?.name ?? null,
      plateNumber: r.Vehicle?.plateNumber ?? null,
      driverId: r.driverId,
      driverName: r.Driver?.name ?? null,
    };
  });
}
