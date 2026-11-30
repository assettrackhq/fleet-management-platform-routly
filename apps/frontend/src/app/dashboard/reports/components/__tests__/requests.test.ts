import { describe, expect, it } from 'vitest';
import type { BuilderState } from '../../catalog';
import { buildGenerateRequest, buildSavedConfig } from '../../requests';
import { buildDateBounds, isValidScheduleTime, mapEventType, mapRowGroupBy } from '../../utils';

const BASE: BuilderState = {
  reportType: 'OBJECTS',
  dateRange: { from: '2026-09-01', to: '2026-09-07' },
  rowGroupBy: 'vehicle',
  selectedMetrics: ['tripCount', 'totalDistance'],
  selectedSensorStats: [],
  selectedEventTypes: ['TRIP_END'],
  vehicleIds: [],
  groupIds: [],
  driverIds: [],
  geofenceIds: [],
  geofenceMode: 'inside',
  severities: [],
  minValue: undefined,
};

describe('report request builders', () => {
  it('sends sensor statistics as stat. columns for a per-vehicle objects report only', () => {
    const state: BuilderState = {
      ...BASE,
      selectedSensorStats: ['fuel_level.initial', 'door.timeOn'],
    };
    expect(buildGenerateRequest(state).columns).toEqual([
      'tripCount',
      'totalDistance',
      'stat.fuel_level.initial',
      'stat.door.timeOn',
    ]);
    // The server offers them to no other grouping, so none is sent.
    expect(buildGenerateRequest({ ...state, rowGroupBy: 'driver' }).columns).toEqual([
      'tripCount',
      'totalDistance',
    ]);
    expect(buildSavedConfig(state).columns).toContain('stat.door.timeOn');
  });

  it('always sends DATE for EVENTS, whatever the builder grouping says', () => {
    for (const rowGroupBy of ['vehicle', 'group', 'driver', 'date'] as const) {
      const request = buildGenerateRequest({ ...BASE, reportType: 'EVENTS', rowGroupBy });
      expect(request.rowGroupBy).toBe('DATE');
    }
    expect(mapRowGroupBy('EVENTS', 'vehicle')).toBe('DATE');
    expect(mapRowGroupBy('OBJECTS', 'group')).toBe('VEHICLE_GROUP');
  });
  it('threads scope into generate and saved configs', () => {
    const state: BuilderState = {
      ...BASE,
      vehicleIds: ['v1'],
      groupIds: ['g1'],
      driverIds: ['d1'],
    };
    const generate = buildGenerateRequest(state);
    expect(generate.vehicleIds).toEqual(['v1']);
    expect(generate.groupIds).toEqual(['g1']);
    expect(generate.driverIds).toEqual(['d1']);

    const saved = buildSavedConfig(state);
    expect(saved.vehicleIds).toEqual(['v1']);
    expect(saved.groupIds).toEqual(['g1']);
    expect(saved.driverIds).toEqual(['d1']);
    expect(saved).not.toHaveProperty('from');
    expect(saved).not.toHaveProperty('to');
  });

  it('omits empty scope rather than sending empty filters', () => {
    const request = buildGenerateRequest(BASE);
    expect(request.vehicleIds).toBeUndefined();
    expect(request.geofenceIds).toBeUndefined();
  });

  it('sends violations filters only on VIOLATIONS', () => {
    const violations = buildGenerateRequest({
      ...BASE,
      reportType: 'VIOLATIONS',
      severities: ['HIGH'],
      minValue: 20,
    });
    expect(violations.severities).toEqual(['HIGH']);
    expect(violations.minValue).toBe(20);

    const driving = buildGenerateRequest({
      ...BASE,
      reportType: 'DRIVING_SCORE',
      severities: ['HIGH'],
      minValue: 20,
    });
    expect(driving.severities).toBeUndefined();
    expect(driving.minValue).toBeUndefined();
  });

  it('sends the geofence dimension only on EVENTS', () => {
    const events = buildGenerateRequest({
      ...BASE,
      reportType: 'EVENTS',
      geofenceIds: ['zone-1'],
      geofenceMode: 'outside',
    });
    expect(events.geofenceIds).toEqual(['zone-1']);
    expect(events.geofenceMode).toBe('outside');

    const objects = buildGenerateRequest({ ...BASE, geofenceIds: ['zone-1'] });
    expect(objects.geofenceIds).toBeUndefined();
  });

  it('normalizes event slugs to DB codes at the builder boundary', () => {
    expect(mapEventType('trip_end')).toBe('TRIP_END');
    expect(mapEventType('TRIP_END')).toBe('TRIP_END');
    // Kebab API slugs: a plain uppercase would send `TRIP-END`, which the
    // backend matches against nothing.
    expect(mapEventType('trip-end')).toBe('TRIP_END');
    expect(mapEventType('speeding')).toBe('SPEEDING_END');
    expect(mapEventType('harsh-braking')).toBe('HARSH_BRAKING');
    expect(mapEventType('idling')).toBe('IDLE_END');
    const request = buildGenerateRequest({
      ...BASE,
      reportType: 'EVENTS',
      selectedEventTypes: ['trip-end'],
    });
    expect(request.eventTypes).toEqual(['TRIP_END']);
  });

  it('builds both date bounds from local wall time', () => {
    const { from, to } = buildDateBounds({ from: '2026-09-01', to: '2026-09-01' });
    // A single picked day covers exactly that day, to its last second.
    expect(new Date(to).getTime() - new Date(from).getTime()).toBe(86_399_000);
    expect(new Date(from).getTime()).toBeLessThan(new Date(to).getTime());
  });

  it('validates schedule times as HH:MM', () => {
    expect(isValidScheduleTime('06:00')).toBe(true);
    expect(isValidScheduleTime('23:59')).toBe(true);
    expect(isValidScheduleTime('24:00')).toBe(false);
    expect(isValidScheduleTime('6:00')).toBe(false);
    expect(isValidScheduleTime('')).toBe(false);
  });
});
