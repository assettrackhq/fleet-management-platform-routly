import type { DrivingScoreReport, ViolationsReport } from '../types.js';

/** One driver, one speeding: D=100, cost=60 → 40, poor. Shared by the export tests. */

const config = {
  reportType: 'DRIVING_SCORE' as const,
  rowGroupBy: 'DRIVER' as const,
  eventTypes: [],
  columns: [],
  from: new Date('2026-03-01T00:00:00Z'),
  to: new Date('2026-03-02T00:00:00Z'),
};

const row = {
  groupKey: 'd1',
  groupLabel: 'Anna',
  driverName: 'Anna',
  trips: 1,
  distanceKm: 100,
  durationSec: 3600,
  violations: 1,
  score: 40,
  level: 'poor',
  cost: 60,
  rate: 1,
  criteria: { speeding: { count: 1, amount: 20, cost: 60 } },
};

export const drivingScore: DrivingScoreReport = {
  type: 'DRIVING_SCORE',
  config,
  rows: [row],
  totals: { ...row, groupKey: 'TOTAL', groupLabel: 'Total', driverName: undefined },
  generatedAt: new Date('2026-03-02T00:00:00Z'),
  meta: {
    organizationName: 'Acme',
    timeZone: 'UTC',
    metric: 'distance',
    bands: { excellent: 95, good: 80, average: 60 },
  },
  kpis: {
    avgScore: 40,
    avgScoreViolators: 40,
    violations: 1,
    violationsPer100km: 1,
    costPer100km: 60,
  },
  criteria: [{ slug: 'speeding', name: 'Speeding' }],
};

export const violations: ViolationsReport = {
  type: 'VIOLATIONS',
  config: { ...config, reportType: 'VIOLATIONS' },
  rows: [],
  totalCount: 0,
  generatedAt: new Date('2026-03-02T00:00:00Z'),
};
