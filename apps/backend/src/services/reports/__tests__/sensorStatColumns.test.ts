import type { PrismaClient } from '@prisma/client';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { describe, expect, it, vi } from 'vitest';
import { getColumns } from '../columns.js';
import { createEmptyRow } from '../objectsHelpers.js';
import { statColumnKeys, statColumnOf, withSensorStats } from '../sensorStatColumns.js';
import type { EventsReport, ObjectsReport, ReportConfig } from '../types.js';

function config(overrides: Partial<ReportConfig> = {}): ReportConfig {
  return {
    reportType: 'OBJECTS',
    rowGroupBy: 'VEHICLE',
    eventTypes: [],
    columns: [],
    from: new Date('2026-09-01T00:00:00Z'),
    to: new Date('2026-09-30T00:00:00Z'),
    ...overrides,
  };
}

function objects(rowGroupBy: ReportConfig['rowGroupBy'] = 'VEHICLE'): ObjectsReport {
  const row = createEmptyRow('vehicle-1', 'Truck');
  row.vehicleId = 'vehicle-1';
  row.vehicleName = 'Truck';
  return {
    type: 'OBJECTS',
    config: config({ rowGroupBy }),
    rows: [row],
    totals: createEmptyRow('TOTAL', 'Total'),
    generatedAt: new Date('2026-10-01T00:00:00Z'),
  };
}

const events: EventsReport = {
  type: 'EVENTS',
  config: config({ reportType: 'EVENTS' }),
  rows: [],
  totalCount: 0,
  generatedAt: new Date('2026-10-01T00:00:00Z'),
};

describe('sensor statistic report columns', () => {
  it('labels each catalogue statistic with its sensor type and unit', () => {
    expect(statColumnOf('stat.fuel_level.initial')).toEqual({
      key: 'stat.fuel_level.initial',
      label: 'Fuel level: initial (L)',
      width: 16,
      format: 'number',
    });
    expect(statColumnOf('stat.temperature.max')?.label).toBe('Temperature: max (°C)');
    expect(statColumnOf('stat.door.timeOn')?.label).toBe('Door: time on (s)');
  });

  it('does not offer a statistic missing from the catalogue', () => {
    expect(statColumnOf('stat.speed.initial')).toBeUndefined();
    expect(statColumnOf('not-a-stat')).toBeUndefined();
  });

  it('keeps catalogue keys in order and drops the rest', () => {
    expect(
      statColumnKeys([
        'stat.fuel_level.initial',
        'vehicleName',
        'stat.temperature.max',
        'stat.fuel_level.initial',
      ])
    ).toEqual(['stat.fuel_level.initial', 'stat.temperature.max']);
  });
});

describe('getColumns for sensor statistics', () => {
  it('returns a selected statistic in its requested order', () => {
    expect(
      getColumns(objects(), ['stat.temperature.max', 'vehicleName', 'stat.fuel_level.initial']).map(
        (col) => col.key
      )
    ).toEqual(['stat.temperature.max', 'vehicleName', 'stat.fuel_level.initial']);
  });

  it('skips a statistic key the catalogue does not offer', () => {
    expect(
      getColumns(objects(), ['stat.speed.initial', 'vehicleName']).map((col) => col.key)
    ).toEqual(['vehicleName']);
  });

  it('offers no statistic column by default', () => {
    expect(getColumns(objects()).map((col) => col.key)).not.toContain('stat.fuel_level.initial');
  });

  it('refuses statistic columns outside OBJECTS grouped by VEHICLE', () => {
    expect(getColumns(objects('DATE'), ['stat.fuel_level.initial'])).toEqual([]);
    expect(getColumns(events, ['stat.fuel_level.initial'])).toEqual([]);
  });
});

describe('withSensorStats without statistic columns', () => {
  it('does nothing and reads no telemetry', async () => {
    const telemetry = {
      getIntervalStatsByIdent: vi.fn(),
    } as unknown as TelemetryStore;
    const report = objects();

    const result = await withSensorStats(
      { prisma: {} as PrismaClient, telemetry },
      report,
      report.config
    );

    expect(result).toBe(report);
    expect(telemetry.getIntervalStatsByIdent).not.toHaveBeenCalled();
    expect(report.rows[0]).not.toHaveProperty('stat.fuel_level.initial');
  });

  it('does nothing when the grouping has no vehicle window', async () => {
    const telemetry = {
      getIntervalStatsByIdent: vi.fn(),
    } as unknown as TelemetryStore;
    const report = objects('DATE');
    report.config.columns = ['stat.fuel_level.initial'];

    await withSensorStats({ prisma: {} as PrismaClient, telemetry }, report, report.config);

    expect(telemetry.getIntervalStatsByIdent).not.toHaveBeenCalled();
  });
});
