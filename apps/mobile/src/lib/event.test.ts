import { describe, expect, it } from 'vitest';
import type { Event } from '@/types';
import { describeEvent, eventLabel, eventTone } from './event';

const event = (type: Event['type'], data: Record<string, unknown> = {}): Event => ({
  id: 'evt_1',
  vehicleId: 'veh_1',
  type,
  timestamp: '2026-08-15T10:00:00.000Z',
  data,
  createdAt: '2026-08-15T10:00:00.000Z',
});

describe('eventLabel', () => {
  it('names every type the backend emits', () => {
    expect(eventLabel('TRIP_START')).toBe('Trip started');
    expect(eventLabel('GEOFENCE_DWELL_MAX')).toBe('Stayed in zone too long');
    // Types the configurable trigger engine adds used to have no label at all.
    expect(eventLabel('PARKING')).toBe('Parking');
    expect(eventLabel('LOW_FUEL')).toBe('Low fuel');
  });
});

describe('eventTone', () => {
  it('reserves alarm for what deserves it', () => {
    expect(eventTone('FUEL_DRAIN')).toBe('critical');
    expect(eventTone('HARSH_BRAKING')).toBe('warning');
    expect(eventTone('TRIP_END')).toBe('neutral');
  });
});

describe('describeEvent', () => {
  it('reads speeding against its limit', () => {
    expect(describeEvent(event('SPEEDING_START', { maxSpeed: 112.4, threshold: 90 }))).toBe(
      '112 km/h in a 90 zone'
    );
  });

  it('reads a trip as distance and time', () => {
    expect(describeEvent(event('TRIP_END', { distance: 42.5, duration: 3900 }))).toBe(
      '42.5 km · 1h 5m'
    );
  });

  it('accepts both names the producers give a duration', () => {
    // The calculators write `duration`; the trigger engine writes
    // `durationSeconds`, and only the first was ever read.
    expect(describeEvent(event('PARKING', { durationSeconds: 1800 }))).toBe('30m');
  });

  it('reads a refuel by volume, and names the zone for geofence events', () => {
    expect(describeEvent(event('FUEL_FILL', { fillAmount: 45.2 }))).toBe('45.2 L');
    expect(describeEvent(event('GEOFENCE_ENTER', { geofenceName: 'Depot' }))).toBe('Depot');
  });

  it('falls back to a threshold trigger stating itself', () => {
    expect(describeEvent(event('LOW_FUEL', { value: 8, parameter: 'fuel' }))).toBe('fuel 8');
  });

  it('says nothing when there is nothing to say', () => {
    expect(describeEvent(event('DRIVER_CHANGED'))).toBeNull();
  });
});
