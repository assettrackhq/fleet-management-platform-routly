import type { ColumnDefinition, ReportConfig } from './types.js';

/**
 * Schedule plus spend, per vehicle, performer or day, and per currency.
 *
 * Money is never added across currencies, so a group that spent in two of
 * them has a row for each. The figures that are not money — plans, their
 * standing, kilometres — belong to the group, not to a currency: they sit on
 * the group's first row and are null on the others, so a column still adds
 * up to the fleet.
 */
export interface MaintenanceReportRow {
  groupKey: string;
  groupLabel: string;
  vehicleId: string | null;
  vehicleName: string | null;
  plateNumber: string | null;
  /** Who logged the work (the DRIVER grouping), not who drives the vehicle. */
  driverName: string | null;
  date: string | null;
  /** ISO 4217; null on a row with no spend to name one for. */
  currency: string | null;
  plans: number | null;
  overdue: number | null;
  dueSoon: number | null;
  records: number;
  distanceKm: number | null;
  costTotal: number;
  costParts: number;
  costLabour: number;
  costPer1000km: number | null;
}

export interface MaintenanceReport {
  type: 'MAINTENANCE';
  config: ReportConfig;
  rows: MaintenanceReportRow[];
  /** One totals row per currency, keyed `TOTAL:<currency>`; at least one. */
  totals: MaintenanceReportRow[];
  generatedAt: Date;
}

export const MAINTENANCE_REPORT_COLUMNS: ColumnDefinition[] = [
  { key: 'groupLabel', label: 'Group', width: 25 },
  { key: 'vehicleName', label: 'Vehicle', width: 20 },
  { key: 'plateNumber', label: 'Plate Number', width: 15 },
  { key: 'driverName', label: 'Performer', width: 20 },
  { key: 'date', label: 'Date', width: 12, format: 'date' },
  { key: 'plans', label: 'Plans', width: 10, format: 'number' },
  { key: 'overdue', label: 'Overdue', width: 10, format: 'number' },
  { key: 'dueSoon', label: 'Due soon', width: 10, format: 'number' },
  { key: 'records', label: 'Services', width: 10, format: 'number' },
  { key: 'distanceKm', label: 'Distance (km)', width: 15, format: 'number' },
  { key: 'currency', label: 'Currency', width: 10 },
  { key: 'costTotal', label: 'Cost total', width: 14, format: 'number' },
  { key: 'costParts', label: 'Parts', width: 12, format: 'number' },
  { key: 'costLabour', label: 'Labour', width: 12, format: 'number' },
  { key: 'costPer1000km', label: 'Cost / 1000 km', width: 16, format: 'number' },
];
