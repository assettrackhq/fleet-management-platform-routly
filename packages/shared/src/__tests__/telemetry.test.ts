import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OFFLINE_THRESHOLD_MINUTES,
  deriveVehicleStatus,
  hasValidCoordinates,
  isPastOfflineThreshold,
  parseTelemetryTimestamp,
  statusesFor,
  vehicleStatusLabel,
} from '../telemetry.js';

const NOW = new Date('2026-08-15T12:00:00.000Z');
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60 * 1000).toISOString();

describe('parseTelemetryTimestamp', () => {
  it('reads ClickHouse timestamps as UTC', () => {
    // "2026-08-15 11:22:34.000" — a space, and no zone. Parsed as local time it
    // would be hours off, which is what made fresh positions look stale.
    const parsed = parseTelemetryTimestamp('2026-08-15 11:22:34.000');
    expect(parsed?.toISOString()).toBe('2026-08-15T11:22:34.000Z');
  });

  it('leaves an explicit zone alone', () => {
    expect(parseTelemetryTimestamp('2026-08-15T11:22:34+02:00')?.toISOString()).toBe(
      '2026-08-15T09:22:34.000Z'
    );
  });

  it('returns null for nothing and for nonsense', () => {
    expect(parseTelemetryTimestamp(undefined)).toBeNull();
    expect(parseTelemetryTimestamp('')).toBeNull();
    expect(parseTelemetryTimestamp('not a date')).toBeNull();
  });
});

describe('isPastOfflineThreshold', () => {
  it('holds a vehicle online up to the threshold and offline past it', () => {
    const thresholdMs = 5 * 60 * 1000;
    const at = (msAgo: number) => new Date(NOW.getTime() - msAgo);
    expect(
      isPastOfflineThreshold(at(thresholdMs), { offlineThresholdMs: thresholdMs, now: NOW })
    ).toBe(false);
    expect(
      isPastOfflineThreshold(at(thresholdMs + 1), { offlineThresholdMs: thresholdMs, now: NOW })
    ).toBe(true);
  });
});

describe('hasValidCoordinates', () => {
  it('rejects the null island a tracker reports without a fix', () => {
    expect(hasValidCoordinates(0, 0)).toBe(false);
    expect(hasValidCoordinates(59.33, 18.06)).toBe(true);
    expect(hasValidCoordinates(undefined, 18.06)).toBe(false);
  });
});

describe('deriveVehicleStatus', () => {
  const position = (over: Record<string, unknown> = {}) => ({
    lat: 59.33,
    lon: 18.06,
    speed: 0,
    ignition: 0,
    timestamp: minutesAgo(1),
    ...over,
  });

  it('is offline without a position at all', () => {
    expect(deriveVehicleStatus(null, { now: NOW })).toBe('offline');
    expect(deriveVehicleStatus(undefined, { now: NOW })).toBe('offline');
  });

  it('is offline without a fix', () => {
    expect(deriveVehicleStatus(position({ lat: 0, lon: 0 }), { now: NOW })).toBe('offline');
  });

  it('is offline once the last position is older than the threshold', () => {
    const stale = position({ timestamp: minutesAgo(DEFAULT_OFFLINE_THRESHOLD_MINUTES + 1) });
    expect(deriveVehicleStatus(stale, { now: NOW })).toBe('offline');
  });

  it('is moving above the speed threshold', () => {
    expect(deriveVehicleStatus(position({ speed: 42 }), { now: NOW })).toBe('moving');
  });

  it('is idle when the engine runs but the vehicle does not move', () => {
    expect(deriveVehicleStatus(position({ ignition: 1 }), { now: NOW })).toBe('idle');
    expect(deriveVehicleStatus(position({ ignition: true }), { now: NOW })).toBe('idle');
  });

  it('is parked with the engine off', () => {
    expect(deriveVehicleStatus(position(), { now: NOW })).toBe('parked');
  });

  it('counts a crawl as parked, not moving', () => {
    // 5 km/h is the threshold; GPS noise on a parked vehicle sits under it.
    expect(deriveVehicleStatus(position({ speed: 5 }), { now: NOW })).toBe('parked');
  });

  it('never calls an unpowered asset idle, whatever its tracker says about ignition', () => {
    // A trailer's tracker is often spliced into the tractor's ignition, so it
    // reports an engine running at a depot the trailer is standing in.
    const running = position({ ignition: 1 });
    expect(deriveVehicleStatus(running, { now: NOW, assetClass: 'UNPOWERED' })).toBe('parked');
    expect(deriveVehicleStatus(running, { now: NOW, assetClass: 'POWERED' })).toBe('idle');
  });

  it('still moves and still goes quiet whatever it is towed by', () => {
    expect(
      deriveVehicleStatus(position({ speed: 42 }), { now: NOW, assetClass: 'UNPOWERED' })
    ).toBe('moving');
    const stale = position({ timestamp: minutesAgo(DEFAULT_OFFLINE_THRESHOLD_MINUTES + 1) });
    expect(deriveVehicleStatus(stale, { now: NOW, assetClass: 'UNPOWERED' })).toBe('offline');
  });

  it('honours a caller-supplied offline threshold', () => {
    const position30 = position({ timestamp: minutesAgo(30) });
    expect(deriveVehicleStatus(position30, { now: NOW, offlineThresholdMs: 60 * 60 * 1000 })).toBe(
      'parked'
    );
  });
});

describe('the status vocabulary', () => {
  it('offers an unpowered asset only the states it can be in', () => {
    expect(statusesFor('UNPOWERED')).toEqual(['moving', 'parked', 'offline']);
    expect(statusesFor('POWERED')).toContain('idle');
  });

  it('says stopped rather than parked, and at rest rather than either', () => {
    expect(vehicleStatusLabel('parked')).toBe('Stopped');
    expect(vehicleStatusLabel('parked', 'UNPOWERED')).toBe('At rest');
    expect(vehicleStatusLabel('idle')).toBe('Idling');
    expect(vehicleStatusLabel('moving', 'UNPOWERED')).toBe('In motion');
  });
});
