import type { PrismaClient } from '@prisma/client';
import { UNASSIGNED_DRIVER } from '../driving/fetch.js';
import { generateDrivingScoreReport } from './driving.js';
import type { ObjectsReportRow, ReportConfig } from './types.js';

/** What a row with no driver or no group is called in the Driving Score report. */
const EMPTY_KEY: Record<string, string> = { DRIVER: UNASSIGNED_DRIVER, VEHICLE_GROUP: 'ungrouped' };

/**
 * The driving score on each row (#369): the Driving Score report's own figure
 * for the same vehicles, window and grouping, so a scorecard here ranks by
 * exactly the number that screen shows. The report's event-type filter picks
 * which events are counted; it does not pick scoring criteria, so it is not
 * passed on. Skipped when the selected columns leave the score out.
 */
export async function attachDrivingScores(
  prisma: PrismaClient,
  config: ReportConfig,
  rows: ObjectsReportRow[],
  totals: ObjectsReportRow
): Promise<void> {
  if (config.columns.length > 0 && !config.columns.includes('drivingScore')) return;

  const scored = await generateDrivingScoreReport(prisma, { ...config, eventTypes: [] });
  const scores = new Map(scored.rows.map((row) => [row.groupKey, row.score]));
  for (const row of rows) {
    const key = row.groupKey === '' ? (EMPTY_KEY[config.rowGroupBy] ?? '') : row.groupKey;
    row.drivingScore = scores.get(key) ?? null;
  }
  totals.drivingScore = scored.totals.score;
}
