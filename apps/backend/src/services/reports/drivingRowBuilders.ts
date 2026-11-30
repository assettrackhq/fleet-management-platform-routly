import { groupByDay } from '../driving/daily.js';
import { type DrivingDataset, UNASSIGNED_DRIVER } from '../driving/fetch.js';
import type { SummaryResult } from '../driving/report.js';
import { criterionCells, type ScoreOptions, scoreObject } from '../driving/score.js';
import {
  addFigures,
  noFigures,
  type ScopedVehicle,
  type SummedFigures,
  scoredRow,
} from './drivingRows.js';
import type { DrivingScoreReportRow, ReportConfig } from './types.js';

/**
 * One row per calendar day, in the time zone the screen counts days in — the
 * same buckets as `/v1/analytics/driving/daily`, with the full row of figures.
 */
export function dayRows(
  dataset: DrivingDataset,
  from: Date,
  config: ReportConfig,
  opts: ScoreOptions
): DrivingScoreReportRow[] {
  const days = groupByDay({ dataset, from, to: config.to, timeZone: config.timeZone ?? 'UTC' });
  return days.map((day) => {
    const scored = scoreObject(day.trips, day.violations, opts);
    const sums = {
      ...scored,
      violations: day.violations.length,
      criteria: criterionCells(day.violations, opts),
    };
    return { ...scoredRow(day.date, day.date, sums, opts), date: day.date };
  });
}

/** VEHICLE and DRIVER rows are the summary's own. */
export function objectRows(
  summary: SummaryResult,
  by: 'vehicle' | 'driver',
  scoped: Map<string, ScopedVehicle>
): DrivingScoreReportRow[] {
  return summary.rows.map((r) => {
    const meta = scoped.get(r.id);
    return {
      groupKey: r.id,
      groupLabel: r.name ?? r.id,
      vehicleId: by === 'vehicle' ? r.id : undefined,
      vehicleName: by === 'vehicle' ? (r.name ?? undefined) : undefined,
      plateNumber: by === 'vehicle' ? meta?.plateNumber : undefined,
      groupId: meta?.groupId ?? undefined,
      groupName: meta?.groupName ?? undefined,
      driverId: by === 'driver' && r.id !== UNASSIGNED_DRIVER ? r.id : undefined,
      driverName: by === 'driver' ? (r.name ?? undefined) : undefined,
      trips: r.trips,
      distanceKm: r.distanceKm,
      durationSec: r.durationSec,
      violations: r.violations,
      score: r.score,
      level: r.level,
      cost: r.cost,
      rate: r.rate,
      criteria: r.criteria,
    };
  });
}

/**
 * Vehicle rows summed into their groups, and each group scored from its summed
 * D and cost — the fleet trend's rule. An average of the vehicles' scores
 * would let a 5 km vehicle weigh as much as a 5 000 km one.
 */
export function foldByGroup(
  rows: Array<SummedFigures & { id: string }>,
  scoped: Map<string, ScopedVehicle>,
  opts: ScoreOptions
): DrivingScoreReportRow[] {
  const groups = new Map<string, { label: string; groupId?: string; sums: SummedFigures }>();
  for (const r of rows) {
    const meta = scoped.get(r.id);
    const key = meta?.groupId ?? 'ungrouped';
    let group = groups.get(key);
    if (!group) {
      group = {
        label: meta?.groupName ?? 'Ungrouped',
        groupId: meta?.groupId ?? undefined,
        sums: noFigures(),
      };
      groups.set(key, group);
    }
    addFigures(group.sums, r);
  }
  return [...groups.entries()].map(([key, g]) => ({
    ...scoredRow(key, g.label, g.sums, opts),
    groupId: g.groupId,
    groupName: g.groupId ? g.label : undefined,
  }));
}
