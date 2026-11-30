import type { EventsReportRow, ObjectsReportRow, Report } from './index.js';

type ApiReportRow = {
  id: string;
  name: string;
  [key: string]: unknown;
};

export type ApiReportResponse = {
  reportType: 'OBJECTS' | 'EVENTS' | 'DRIVING_SCORE' | 'VIOLATIONS' | 'MAINTENANCE';
  rowGroupBy: string;
  from: string;
  to: string;
  generatedAt: string;
  rows: ApiReportRow[];
  totals?: Record<string, unknown>;
  totalCount?: number;
  warning?: string;
  limited?: boolean;
  filteredCount?: number;
};

const OBJECTS_TOTAL_FIELDS: Array<keyof ObjectsReportRow> = [
  'eventCount',
  'tripCount',
  'totalDistance',
  'maxSpeed',
  'ecoScore',
  'drivingScore',
  'speedingCount',
  'harshAccelerationCount',
  'harshBrakingCount',
  'harshCorneringCount',
  'idleCount',
  'totalIdleDuration',
  'fuelFillCount',
  'fuelDrainCount',
];

const MAINTENANCE_COUNTS = ['plans', 'overdue', 'dueSoon', 'records', 'distanceKm'] as const;

function buildTotals(row: ObjectsReportRow): Record<string, number | null> {
  const totals: Record<string, number | null> = {};
  for (const key of OBJECTS_TOTAL_FIELDS) {
    totals[key] = row[key] as number | null;
  }
  return totals;
}

export function toApiReport(report: Report): ApiReportResponse {
  const base = {
    reportType: report.type,
    rowGroupBy: report.config.rowGroupBy,
    from: report.config.from.toISOString(),
    to: report.config.to.toISOString(),
    generatedAt: report.generatedAt.toISOString(),
  };

  if (report.type === 'OBJECTS') {
    const rows = report.rows.map((row) => {
      const { groupKey, groupLabel, ...rest } = row;
      return { id: groupKey, name: groupLabel, ...rest };
    });
    return { ...base, rows, totals: buildTotals(report.totals) };
  }

  if (report.type === 'MAINTENANCE') {
    // Money has a totals row per currency, so those travel at the end of
    // `rows` (ids `TOTAL:<currency>`), as in the files. The `totals` figures
    // are the ones that add across currencies: plans, standing, services,
    // kilometres.
    const rows = [...report.rows, ...report.totals].map((row) => {
      const { groupKey, groupLabel, ...rest } = row;
      return { id: groupKey, name: groupLabel, ...rest };
    });
    const totals: Record<string, number> = {};
    for (const key of MAINTENANCE_COUNTS) {
      totals[key] = report.totals.reduce((sum, row) => sum + (row[key] ?? 0), 0);
    }
    return { ...base, rows, totals };
  }

  if (report.type === 'DRIVING_SCORE') {
    const rows = report.rows.map((row) => {
      const { groupKey, groupLabel, ...rest } = row;
      return { id: groupKey, name: groupLabel, ...rest };
    });
    // The contract's totals are figures, number or null. The labels and the
    // level are words — the level follows from the score, and the file
    // exports carry it — so they stay out of the JSON totals.
    const totals: Record<string, number | null> = {};
    for (const [key, value] of Object.entries(report.totals)) {
      if (typeof value === 'number' || value === null) totals[key] = value;
    }
    return { ...base, rows, totals };
  }

  if (report.type === 'VIOLATIONS') {
    const rows = report.rows.map((row) => ({
      name: row.criterionName,
      ...row,
      id: row.id,
      timestamp: row.timestamp.toISOString(),
    }));
    return {
      ...base,
      rows,
      totalCount: report.totalCount,
      ...(report.warning && { warning: report.warning }),
      ...(report.limited && { limited: report.limited }),
    };
  }

  const rows = report.rows.map((row: EventsReportRow) => ({
    id: row.id,
    name: row.vehicleName,
    vehicleName: row.vehicleName,
    vehicleId: row.vehicleId,
    plateNumber: row.plateNumber,
    driverName: row.driverName,
    eventType: row.eventType,
    timestamp: row.timestamp.toISOString(),
    endTimestamp: row.endTimestamp ? row.endTimestamp.toISOString() : null,
    duration: row.duration,
    lat: row.lat ?? null,
    lon: row.lon ?? null,
    data: row.data,
  }));

  return {
    ...base,
    rows,
    totalCount: report.totalCount,
    // Pass through warning/limited if results were truncated
    ...(report.warning && { warning: report.warning }),
    ...(report.limited && { limited: report.limited }),
    ...(report.filteredCount !== undefined && { filteredCount: report.filteredCount }),
  };
}
