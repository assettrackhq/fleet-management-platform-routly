import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { exportToCsv, exportToExcel } from '../../exporters.js';
import { reportTitle, reportTotals } from '../layout.js';
import { currencyTotals } from '../maintenanceRows.js';
import type { MaintenanceReport, MaintenanceReportRow } from '../maintenanceTypes.js';
import { drivingScore, violations } from './drivingFixture.js';

/**
 * The Driving Score reports in a file: their own title, and the totals row a
 * Driving Score report sums to — not the events report they used to fall
 * through to.
 */

describe('Driving Score exports', () => {
  it('names each report for what it is', () => {
    expect(reportTitle(drivingScore)).toBe('Driving Score Report');
    expect(reportTitle(violations)).toBe('Violations Report');
  });

  it('keeps the totals row for Driving Score, and has none for the feed', () => {
    expect(reportTotals(drivingScore)).toMatchObject({ groupLabel: 'Total', violations: 1 });
    expect(reportTotals(violations)).toBeUndefined();
  });

  it('writes the totals row as the last CSV line', () => {
    const lines = exportToCsv(drivingScore).trim().split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[2]).toContain('"Total"');
  });

  it('carries a count, amount and cost column per criterion, as the screen does', () => {
    const [header, anna] = exportToCsv(drivingScore).trim().split('\n');
    expect(header).toContain('"Speeding";"Speeding, km";"Speeding, cost"');
    expect(anna.endsWith('"1";"20";"60"')).toBe(true);
  });

  it('titles the sheet and appends the totals row in XLSX', async () => {
    const workbook = new ExcelJS.Workbook();
    // exceljs types its Buffer narrower than Node 22 hands one back.
    await workbook.xlsx.load((await exportToExcel(drivingScore)) as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0];
    expect(sheet.name).toBe('Driving Score Report');
    expect(sheet.rowCount).toBe(3);
    expect(sheet.getRow(3).getCell(1).value).toBe('Total');
  });

  it('drops the header line when asked without one', () => {
    const lines = exportToCsv(drivingScore, { includeHeader: false }).trim().split('\n');
    expect(lines).toHaveLength(2);
    // The data row comes first, then the totals: no header line in front.
    expect(lines[0].startsWith('"Anna";')).toBe(true);
    expect(lines[1].startsWith('"Total";')).toBe(true);
  });
});

describe('Maintenance exports', () => {
  const row = (currency: string, costTotal: number): MaintenanceReportRow => ({
    groupKey: 'v1',
    groupLabel: 'Truck',
    vehicleId: 'v1',
    vehicleName: 'Truck',
    plateNumber: 'A1',
    driverName: null,
    date: null,
    currency,
    plans: currency === 'EUR' ? 1 : null,
    overdue: currency === 'EUR' ? 1 : null,
    dueSoon: currency === 'EUR' ? 0 : null,
    records: 1,
    distanceKm: currency === 'EUR' ? 500 : null,
    costTotal,
    costParts: 0,
    costLabour: costTotal,
    costPer1000km: null,
  });
  const rows = [row('EUR', 100), row('SEK', 900)];
  const maintenance: MaintenanceReport = {
    type: 'MAINTENANCE',
    config: {
      reportType: 'MAINTENANCE',
      rowGroupBy: 'VEHICLE',
      eventTypes: [],
      columns: [],
      from: new Date('2026-09-01T00:00:00Z'),
      to: new Date('2026-09-30T00:00:00Z'),
    },
    rows,
    totals: currencyTotals(rows),
    generatedAt: new Date('2026-10-01T00:00:00Z'),
  };

  it('titles the maintenance report and closes it with a total per currency', () => {
    expect(reportTitle(maintenance)).toBe('Maintenance Report');
    // No single totals row: one would add euros to kronor.
    expect(reportTotals(maintenance)).toBeUndefined();
    const lines = exportToCsv(maintenance).trim().split('\n');
    // Header, two data rows, two totals rows — and nothing summed across.
    expect(lines).toHaveLength(5);
    expect(lines.slice(3).join('\n')).toMatch(/EUR[\s\S]*SEK/);
    expect(lines.slice(1).join('\n')).not.toMatch(/(^|;)"?1000(\.0+)?"?(;|$)/m);
  });
});
