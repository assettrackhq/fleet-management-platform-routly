import { describe, expect, it } from 'vitest';
import {
  assembleActiveStates,
  primaryStateOf,
  systemSlugForStatus,
} from '../../../services/fleetStream/activeStates/index.js';
import { display, displays } from './activeStates.fixtures.js';

describe('systemSlugForStatus', () => {
  it('names the system state for a derived status', () => {
    expect(systemSlugForStatus('moving')).toBe('moving');
    expect(systemSlugForStatus('idle')).toBe('idling');
    expect(systemSlugForStatus('parked')).toBe('parked');
    expect(systemSlugForStatus('offline')).toBe('offline');
  });
});

describe('assembleActiveStates', () => {
  it('always carries the derived system state', () => {
    const states = assembleActiveStates({
      status: 'moving',
      openStates: [],
      lastEvent: null,
      displays: displays(),
    });
    expect(states.map((state) => state.slug)).toContain('moving');
    expect(primaryStateOf(states)?.slug).toBe('moving');
  });

  it('ignores an open offline row once telemetry says the vehicle is back', () => {
    const states = assembleActiveStates({
      status: 'moving',
      openStates: [{ type: 'offline', begin: new Date('2026-10-07T12:00:00Z') }],
      lastEvent: null,
      displays: displays(),
    });
    expect(states.map((state) => state.slug)).toEqual(['moving']);
  });

  it('adds open configured states and orders by priority', () => {
    const states = assembleActiveStates({
      status: 'moving',
      openStates: [{ type: 'door-open', begin: new Date('2026-10-07T11:00:00Z') }],
      lastEvent: null,
      displays: displays(),
    });
    expect(states.map((state) => state.slug)).toEqual(['door-open', 'moving']);
    expect(primaryStateOf(states)?.slug).toBe('door-open');
    expect(primaryStateOf(states)?.since).toBe('2026-10-07T11:00:00.000Z');
  });

  it('hides types flagged for neither the map nor the list', () => {
    const states = assembleActiveStates({
      status: 'moving',
      openStates: [{ type: 'hidden-type', begin: new Date() }],
      lastEvent: null,
      displays: displays(),
    });
    expect(states.map((state) => state.slug)).not.toContain('hidden-type');
  });

  it('reads in-geofence from open visits, earliest first', () => {
    const states = assembleActiveStates({
      status: 'parked',
      openStates: [
        { type: 'geofence-visit', begin: new Date('2026-10-07T11:30:00Z') },
        { type: 'geofence-visit', begin: new Date('2026-10-07T10:00:00Z') },
      ],
      lastEvent: null,
      displays: displays(),
    });
    const geo = states.find((state) => state.slug === 'in-geofence');
    expect(geo?.since).toBe('2026-10-07T10:00:00.000Z');
  });

  it('holds a POINT type for its window after the moment', () => {
    const point = display('fuel-fill', { holdMinutes: 10 }, { stateMode: 'POINT' });
    const withPoint = displays();
    withPoint.set('fuel-fill', point);
    const states = assembleActiveStates({
      status: 'parked',
      openStates: [],
      lastEvent: { type: 'FUEL_FILL', timestamp: '2026-10-07T11:55:00.000Z' },
      displays: withPoint,
      now: new Date('2026-10-07T12:00:00.000Z').getTime(),
    });
    expect(states.map((state) => state.slug)).toContain('fuel-fill');

    const expired = assembleActiveStates({
      status: 'parked',
      openStates: [],
      lastEvent: { type: 'FUEL_FILL', timestamp: '2026-10-07T11:00:00.000Z' },
      displays: withPoint,
      now: new Date('2026-10-07T12:00:00.000Z').getTime(),
    });
    expect(expired.map((state) => state.slug)).not.toContain('fuel-fill');
  });

  it('holds nothing for a moment that has not happened yet', () => {
    const point = display('fuel-fill', { holdMinutes: 10 }, { stateMode: 'POINT' });
    const withPoint = displays();
    withPoint.set('fuel-fill', point);
    // A tracker whose clock runs ahead stamps the future. Without the guard
    // `now - at` is negative, which reads as "within the window" and lights
    // the state until real time catches up with the stamp.
    const ahead = assembleActiveStates({
      status: 'parked',
      openStates: [],
      lastEvent: { type: 'FUEL_FILL', timestamp: '2026-10-07T18:00:00.000Z' },
      displays: withPoint,
      now: new Date('2026-10-07T12:00:00.000Z').getTime(),
    });
    expect(ahead.map((state) => state.slug)).not.toContain('fuel-fill');
  });

  it('returns null primary for nothing visible', () => {
    expect(primaryStateOf([])).toBeNull();
  });
});
