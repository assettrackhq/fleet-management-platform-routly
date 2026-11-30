import type { Content, ContentTable } from 'pdfmake/interfaces';
import { describe, expect, it } from 'vitest';
import { getDefaultBrandingSettings } from '../../branding.js';
import { drivingScore, violations } from '../../reports/__tests__/drivingFixture.js';
import { currencyTotals } from '../../reports/maintenanceRows.js';
import type { MaintenanceReport } from '../../reports/maintenanceTypes.js';
import { calculateTotals } from '../../reports/objectsHelpers.js';
import type { ObjectsReport, Report, ReportConfig } from '../../reports/types.js';
import { buildDocDefinition } from '../exporter.js';

/**
 * The generic report table in the PDF: columns that fit the page, a line that
 * says so when there is nothing to show, and headers in the reader's language.
 */

const branding = getDefaultBrandingSettings();

function config(reportType: ReportConfig['reportType'], language = 'en'): ReportConfig {
  return {
    reportType,
    rowGroupBy: 'VEHICLE',
    eventTypes: [],
    columns: [],
    from: new Date('2026-09-01T00:00:00Z'),
    to: new Date('2026-09-30T00:00:00Z'),
    language,
  };
}

const emptyObjects: ObjectsReport = {
  type: 'OBJECTS',
  config: config('OBJECTS'),
  rows: [],
  totals: calculateTotals([]),
  generatedAt: new Date('2026-10-01T00:00:00Z'),
};

const emptyMaintenance: MaintenanceReport = {
  type: 'MAINTENANCE',
  config: config('MAINTENANCE'),
  rows: [],
  totals: currencyTotals([]),
  generatedAt: new Date('2026-10-01T00:00:00Z'),
};

function table(report: Report): ContentTable {
  const content = buildDocDefinition(report, branding).content as Content[];
  return content.find((c) => typeof c === 'object' && c !== null && 'table' in c) as ContentTable;
}

const cellText = (cell: unknown) => (cell as { text: string }).text;

describe('report PDF table', () => {
  it.each([
    ['OBJECTS', emptyObjects],
    ['MAINTENANCE', emptyMaintenance],
  ])('fits every %s column on the page', (_type, report) => {
    const widths = table(report).table.widths as string[];
    const total = widths.reduce((sum, width) => sum + Number.parseFloat(width), 0);
    expect(total).toBeLessThanOrEqual(100.0001);
    expect(total).toBeCloseTo(100, 4);
    for (const width of widths) expect(Number.parseFloat(width)).toBeGreaterThanOrEqual(4);
  });

  it.each([
    ['OBJECTS', emptyObjects],
    ['MAINTENANCE', emptyMaintenance],
    ['DRIVING_SCORE', { ...drivingScore, rows: [] }],
    ['VIOLATIONS', { ...violations, rows: [] }],
  ] as Array<[string, Report]>)('says a %s period had no rows, totals or not', (_type, report) => {
    const { body } = table(report).table;
    expect(body).toHaveLength(2);
    expect(cellText(body[1][0])).toBe('No rows in this period');
    expect(body[1][0]).toMatchObject({ colSpan: body[0].length });
  });

  it('heads a Russian maintenance table in Russian', () => {
    const ru = { ...emptyMaintenance, config: config('MAINTENANCE', 'ru') };
    const header = table(ru).table.body[0].map(cellText);
    expect(header).toEqual(
      expect.arrayContaining(['Исполнитель', 'Обслуживаний', 'Работы', 'Запчасти', 'Валюта'])
    );
    expect(new Set(header).size).toBe(header.length);
  });
});
