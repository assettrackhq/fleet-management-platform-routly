import type { PrismaClient } from '@prisma/client';
import { fetchDrivingDataset } from '../driving/fetch.js';
import { pickCriteria, resolveDrivingOptions } from '../driving/options.js';
import { buildSummary } from '../driving/report.js';
import { dayRows, foldByGroup, objectRows } from './drivingRowBuilders.js';
import {
  addFigures,
  emptyDrivingScoreRow,
  noFigures,
  organizationName,
  scopedVehicles,
  scoredRow,
} from './drivingRows.js';
import type { DrivingScoreReport, ReportConfig } from './types.js';

export { generateViolationsReport } from './violations.js';

/**
 * Driving Score report generator.
 *
 * Reuses the analytics builders (`fetchDrivingDataset`, `buildSummary`,
 * `groupByDay`), so a downloaded file converges with the screen by
 * construction rather than by review discipline: the same vehicles, the same
 * `since` trim, the same criteria, the same day boundaries — and the same
 * fleet KPIs the PDF prints as cards.
 */

function emptyReport(
  config: ReportConfig,
  meta: Partial<DrivingScoreReport['meta']> = {}
): DrivingScoreReport {
  return {
    type: 'DRIVING_SCORE',
    config,
    rows: [],
    totals: emptyDrivingScoreRow('TOTAL', 'Total'),
    generatedAt: new Date(),
    meta: {
      organizationName: null,
      timeZone: config.timeZone ?? 'UTC',
      metric: 'distance',
      ...meta,
    },
    kpis: {
      avgScore: null,
      avgScoreViolators: null,
      violations: 0,
      violationsPer100km: 0,
      costPer100km: 0,
    },
    criteria: [],
  };
}

export async function generateDrivingScoreReport(
  prisma: PrismaClient,
  config: ReportConfig
): Promise<DrivingScoreReport> {
  if (config.restrictedToEmptyScope || !config.organizationId) return emptyReport(config);

  const [scoped, { opts, since, defaultCriteria }, orgName] = await Promise.all([
    scopedVehicles(prisma, config),
    resolveDrivingOptions(prisma, config.organizationId),
    organizationName(prisma, config.organizationId),
  ]);
  const meta = { organizationName: orgName, metric: opts.metric, bands: opts.bands };
  const criteria = pickCriteria(config.eventTypes, defaultCriteria);
  const from = since && since > config.from ? since : config.from;
  if (scoped.size === 0 || from >= config.to || criteria.length === 0) {
    return emptyReport(config, meta);
  }

  const dataset = await fetchDrivingDataset(prisma, {
    vehicleIds: [...scoped.keys()],
    driverIds: config.driverIds,
    from,
    to: config.to,
    criteria,
  });

  // One summary for both the rows and the KPI cards: drivers when the report
  // is about drivers, vehicles otherwise — a day or a group is not an object
  // a fleet average is taken over.
  const by = config.rowGroupBy === 'DRIVER' ? 'driver' : 'vehicle';
  const summary = buildSummary({ dataset, by, from, to: config.to, opts, criteriaOrder: criteria });

  const rows =
    config.rowGroupBy === 'DATE'
      ? dayRows(dataset, from, config, opts)
      : config.rowGroupBy === 'VEHICLE_GROUP'
        ? foldByGroup(summary.rows, scoped, opts)
        : objectRows(summary, by, scoped);

  // The totals row is scored like any other: from the summed D and cost.
  const sums = noFigures();
  for (const row of rows) addFigures(sums, row);

  const { fleet } = summary;
  return {
    ...emptyReport(config, meta),
    rows,
    totals: scoredRow('TOTAL', 'Total', sums, opts),
    kpis: {
      avgScore: fleet.avgScore,
      avgScoreViolators: fleet.avgScoreViolators,
      violations: fleet.violations,
      violationsPer100km: fleet.violationsPer100km,
      costPer100km: fleet.costPer100km,
    },
    // Only criteria that occurred get a column; the profile order keeps a
    // criterion in the same place in every file.
    criteria: summary.criteria
      .filter((c) => sums.criteria[c.slug])
      .map((c) => ({ slug: c.slug, name: c.name })),
  };
}
