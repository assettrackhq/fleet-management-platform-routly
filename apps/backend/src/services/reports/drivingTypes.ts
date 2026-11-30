import type { ColumnDefinition, ReportConfig } from './types.js';

/**
 * Driving Score reports (`apps/docs/docs/concepts/driving-score.md`, "Reports and API").
 *
 * The rows are the analytics shapes, not a new model: `DRIVING_SCORE` is one
 * summary row per object (plus the fleet totals), `VIOLATIONS` is the
 * violation feed. Whatever the screen shows, the file carries — the export
 * path reuses the same builders, so the XLSX cannot drift from the page.
 */
export interface DrivingScoreReportRow {
  groupKey: string;
  groupLabel: string;
  vehicleId?: string;
  vehicleName?: string;
  plateNumber?: string;
  groupId?: string;
  groupName?: string;
  driverId?: string;
  driverName?: string;
  date?: string;
  trips: number;
  distanceKm: number;
  durationSec: number;
  violations: number;
  score: number | null;
  level: string | null;
  cost: number;
  rate: number;
  /** Per criterion: `count · magnitude (cost)`, as the screen's columns. */
  criteria?: Record<string, { count: number; amount: number; cost: number }>;
}

/** What the PDF header says about the report, beyond the period. */
interface DrivingReportMeta {
  organizationName: string | null;
  timeZone: string;
  metric: 'distance' | 'duration';
  /** The level boundaries the scores were judged by, for colouring a KPI card. */
  bands?: { excellent: number; good: number; average: number };
}

/** The fleet KPI cards: the summary's `fleet` block. */
interface DrivingKpis {
  avgScore: number | null;
  avgScoreViolators: number | null;
  violations: number;
  violationsPer100km: number;
  costPer100km: number;
}

export interface DrivingScoreReport {
  type: 'DRIVING_SCORE';
  config: ReportConfig;
  rows: DrivingScoreReportRow[];
  totals: DrivingScoreReportRow;
  generatedAt: Date;
  meta: DrivingReportMeta;
  kpis: DrivingKpis;
  /** The criteria that have columns, in the profile's order. */
  criteria: Array<{ slug: string; name: string }>;
}

interface ViolationsReportRow {
  id: string;
  vehicleId: string;
  vehicleName: string | null;
  plateNumber: string | null;
  driverId: string | null;
  driverName: string | null;
  criterion: string;
  criterionName: string;
  timestamp: Date;
  value: number;
  severity: string;
  tier: number;
  lat: number | null;
  lon: number | null;
}

export interface ViolationsReport {
  type: 'VIOLATIONS';
  config: ReportConfig;
  rows: ViolationsReportRow[];
  totalCount: number;
  generatedAt: Date;
  meta?: DrivingReportMeta;
  warning?: string;
  limited?: boolean;
}

export const DRIVING_SCORE_REPORT_COLUMNS: ColumnDefinition[] = [
  { key: 'groupLabel', label: 'Group', width: 25 },
  { key: 'vehicleName', label: 'Vehicle', width: 20 },
  { key: 'plateNumber', label: 'Plate Number', width: 15 },
  { key: 'driverName', label: 'Driver', width: 20 },
  { key: 'date', label: 'Date', width: 12, format: 'date' },
  { key: 'trips', label: 'Trips', width: 10, format: 'number' },
  { key: 'distanceKm', label: 'Distance (km)', width: 15, format: 'number' },
  { key: 'durationSec', label: 'Duration (s)', width: 14, format: 'number' },
  { key: 'violations', label: 'Violations', width: 12, format: 'number' },
  { key: 'score', label: 'Score', width: 10, format: 'number' },
  { key: 'level', label: 'Level', width: 12 },
  { key: 'cost', label: 'Cost', width: 10, format: 'number' },
  { key: 'rate', label: 'Violations / 100 km', width: 18, format: 'number' },
];

export const VIOLATIONS_REPORT_COLUMNS: ColumnDefinition[] = [
  { key: 'timestamp', label: 'Time', width: 20, format: 'datetime' },
  { key: 'vehicleName', label: 'Vehicle', width: 20 },
  { key: 'plateNumber', label: 'Plate Number', width: 15 },
  { key: 'driverName', label: 'Driver', width: 20 },
  { key: 'criterionName', label: 'Violation', width: 22 },
  { key: 'value', label: 'Value', width: 10, format: 'number' },
  { key: 'severity', label: 'Severity', width: 12 },
  { key: 'tier', label: 'Tier', width: 8, format: 'number' },
  { key: 'lat', label: 'Latitude', width: 12, format: 'number' },
  { key: 'lon', label: 'Longitude', width: 12, format: 'number' },
];
