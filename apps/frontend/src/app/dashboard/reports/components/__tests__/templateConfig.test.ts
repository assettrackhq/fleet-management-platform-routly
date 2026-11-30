import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReportTemplate } from '@/lib/api/types';
import { draftFor, periodRange, templateInput } from '../../templateConfig';

afterEach(() => vi.useRealTimers());

describe('template configuration', () => {
  it('runs exactly the selected number of calendar days, including the end day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-30T12:00:00Z'));
    expect(periodRange('LAST_7_DAYS')).toEqual({ from: '2026-03-24', to: '2026-03-30' });
    expect(periodRange('LAST_30_DAYS')).toEqual({ from: '2026-03-01', to: '2026-03-30' });
    expect(periodRange('YESTERDAY')).toEqual({ from: '2026-03-29', to: '2026-03-29' });
  });

  it('saves only the filters applicable to the selected report type', () => {
    const template: ReportTemplate = {
      id: 'depot-events',
      name: 'Depot events',
      description: null,
      reportType: 'EVENTS',
      rowGroupBy: 'DATE',
      eventTypes: ['TRIP_END'],
      columns: [],
      defaultPeriod: 'LAST_7_DAYS',
      isDefault: false,
      canEdit: true,
      canChangeDelivery: true,
      owner: null,
      config: { reportType: 'EVENTS', rowGroupBy: 'DATE', geofenceIds: ['depot'], format: 'pdf' },
      schedule: null,
      scheduleLabel: null,
      recipients: [],
      lastRunAt: null,
      lastStatus: null,
      lastError: null,
      createdAt: '2026-03-01T12:00:00Z',
      updatedAt: '2026-03-01T12:00:00Z',
    };
    const draft = draftFor(template);
    draft.content.reportType = 'VIOLATIONS';
    draft.content.geofenceIds = ['depot'];
    draft.content.selectedEventTypes = ['TRIP_END'];
    draft.content.severities = ['HIGH'];
    draft.content.minValue = 80;
    const input = templateInput(draft, template);
    expect(input.config).toMatchObject({
      reportType: 'VIOLATIONS',
      severities: ['HIGH'],
      minValue: 80,
    });
    expect(input.config).not.toHaveProperty('geofenceIds');
    expect(input.config).not.toHaveProperty('eventTypes');
    expect(input.config.format).toBe('pdf');
    expect(input.columns).toEqual([]);
    expect(input.eventTypes).toEqual([]);
  });

  it('splits saved columns into metrics and sensor statistics and joins them back', () => {
    const template: ReportTemplate = {
      id: 'fuel-by-vehicle',
      name: 'Fuel by vehicle',
      description: null,
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      eventTypes: [],
      columns: ['tripCount', 'stat.fuel_level.final', 'stat.not_a_sensor.max'],
      defaultPeriod: 'LAST_7_DAYS',
      config: {},
      schedule: null,
      recipients: [],
    } as unknown as ReportTemplate;
    const draft = draftFor(template);
    expect(draft.content.selectedMetrics).toEqual(['tripCount']);
    expect(draft.content.selectedSensorStats).toEqual(['fuel_level.final']);
    expect(templateInput(draft, template).columns).toEqual(['tripCount', 'stat.fuel_level.final']);
    // Another grouping has no per-vehicle window, so the statistics are not saved with it.
    const byDriver = { ...draft, content: { ...draft.content, rowGroupBy: 'driver' as const } };
    expect(templateInput(byDriver, template).columns).toEqual(['tripCount']);
  });
});
