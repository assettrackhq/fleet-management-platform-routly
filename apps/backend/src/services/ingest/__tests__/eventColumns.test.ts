import { describe, expect, it } from 'vitest';
import { eventColumns } from '../eventColumns.js';

describe('eventColumns', () => {
  it('lifts litres, references and durations out of data', () => {
    expect(eventColumns({ type: 'FUEL_FILL', data: { fillAmount: 42 } }).value).toBe(42);
    expect(eventColumns({ type: 'FUEL_DRAIN', data: { volume: 7 } }).value).toBe(7);
    expect(eventColumns({ type: 'IDLE_END', data: { duration: 300 } }).value).toBe(300);
    expect(eventColumns({ type: 'GEOFENCE_DWELL_MAX', data: { dwellMinutes: 12 } }).value).toBe(12);
  });

  it('keeps the references and leaves a figureless event null', () => {
    const data = { eventTypeId: 'type-1', geofenceId: 'zone-1' };
    expect(eventColumns({ type: 'GEOFENCE_ENTER', data })).toEqual({
      eventTypeId: 'type-1',
      geofenceId: 'zone-1',
      value: null,
    });
    expect(eventColumns({ type: 'TRIP_START', data: {} })).toEqual({
      eventTypeId: null,
      geofenceId: null,
      value: null,
    });
  });
});
