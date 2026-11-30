import type { Prisma, PrismaClient } from '@prisma/client';
import { resolveNamedScope } from '../../lib/rbac/index.js';
import {
  type CriterionCell,
  computeScore,
  levelFor,
  meetsGate,
  type ScoreOptions,
} from '../driving/score.js';
import type { DrivingScoreReportRow, ReportConfig } from './types.js';

/**
 * Pieces the two Driving Score report generators share: which vehicles a
 * report covers, and how a row of summed figures becomes a scored row.
 */

export interface ScopedVehicle {
  name: string;
  plateNumber: string;
  groupId: string | null;
  groupName: string | null;
}

/**
 * The vehicles a report covers: the organisation's, narrowed by the ids and
 * groups asked for — exactly the set `/v1/analytics/driving/*` reads.
 *
 * Not by `isActive`: a vehicle retired last week still drove in the period,
 * and its violations are on the screen. Not by `Vehicle.driverId` either — that
 * is who drives it *now*. The driver filter is `Activity.driverId`, applied by
 * the fetch, which is who was driving when it happened.
 */
export async function scopedVehicles(
  prisma: PrismaClient,
  config: ReportConfig
): Promise<Map<string, ScopedVehicle>> {
  const { vehicleIds, groupIds, organizationId } = config;
  // A group names its whole subtree, as in every list filter.
  const scope = await resolveNamedScope({ prisma }, organizationId, { vehicleIds, groupIds });
  if (scope.kind === 'none') return new Map();
  const where: Prisma.VehicleWhereInput = scope.kind === 'ids' ? { id: { in: scope.ids } } : {};
  if (organizationId) where.organizationId = organizationId;

  const vehicles = await prisma.vehicle.findMany({
    where,
    select: {
      id: true,
      name: true,
      plateNumber: true,
      groupId: true,
      group: { select: { name: true } },
    },
  });
  return new Map(
    vehicles.map((v) => [
      v.id,
      {
        name: v.name,
        plateNumber: v.plateNumber,
        groupId: v.groupId,
        groupName: v.group?.name ?? null,
      },
    ])
  );
}

export interface SummedFigures {
  trips: number;
  distanceKm: number;
  durationSec: number;
  violations: number;
  cost: number;
  criteria: Record<string, CriterionCell>;
}

/**
 * A row scored from its summed D and cost — the formula of `score.ts`, gated on
 * kilometres, rounded, with its level. What a group, a day or the totals row
 * is worth; never an average of the scores inside it.
 */
export function scoredRow(
  key: string,
  label: string,
  sums: SummedFigures,
  opts: ScoreOptions
): DrivingScoreReportRow {
  const basis = opts.metric === 'duration' ? sums.durationSec : sums.distanceKm;
  const score = meetsGate(sums.distanceKm, opts.minDistanceKm)
    ? computeScore(basis, sums.cost)
    : null;
  return {
    groupKey: key,
    groupLabel: label,
    trips: sums.trips,
    distanceKm: sums.distanceKm,
    durationSec: sums.durationSec,
    violations: sums.violations,
    cost: sums.cost,
    criteria: sums.criteria,
    score,
    level: levelFor(score, opts.bands),
    rate: sums.distanceKm > 0 ? (100 * sums.violations) / sums.distanceKm : 0,
  };
}

export function emptyDrivingScoreRow(key: string, label: string): DrivingScoreReportRow {
  return {
    groupKey: key,
    groupLabel: label,
    trips: 0,
    distanceKm: 0,
    durationSec: 0,
    violations: 0,
    score: null,
    level: null,
    cost: 0,
    rate: 0,
  };
}

/** Adds one row's figures into a running sum. */
export function addFigures(
  into: SummedFigures,
  row: Omit<SummedFigures, 'criteria'> & { criteria?: SummedFigures['criteria'] }
): void {
  into.trips += row.trips;
  into.distanceKm += row.distanceKm;
  into.durationSec += row.durationSec;
  into.violations += row.violations;
  into.cost += row.cost;
  for (const [slug, cell] of Object.entries(row.criteria ?? {})) {
    const sum = into.criteria[slug] ?? { count: 0, amount: 0, cost: 0 };
    into.criteria[slug] = sum;
    sum.count += cell.count;
    sum.amount += cell.amount;
    sum.cost += cell.cost;
  }
}

export const noFigures = (): SummedFigures => ({
  trips: 0,
  distanceKm: 0,
  durationSec: 0,
  violations: 0,
  cost: 0,
  criteria: {},
});

/** The organisation's name for the PDF header; null when it cannot be read. */
export async function organizationName(
  prisma: PrismaClient,
  organizationId: string
): Promise<string | null> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { name: true },
  });
  return org?.name ?? null;
}
