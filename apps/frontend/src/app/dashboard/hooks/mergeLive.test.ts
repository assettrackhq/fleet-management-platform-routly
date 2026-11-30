import { describe, expect, it } from 'vitest';
import type { LiveVehicle } from '@/lib/api';
import type { FleetRow } from '../components';
import { mergeLive } from './mergeLive';

/**
 * The map draws its markers from list rows polled once a minute; the stream
 * patches the live snapshot. Unless the snapshot's position reaches the row,
 * a streamed move never moves a marker — which is how #81 shipped.
 */

const row: FleetRow = {
  id: 'v1',
  name: 'Truck 1',
  status: 'stopped',
  speed: 0,
  location: '',
  fuel: null,
  lat: 52.2,
  lng: 21.0,
  heading: 10,
  lastSeen: '2026-10-07T10:00:00.000Z',
};

function live(overrides: Partial<LiveVehicle> = {}): LiveVehicle {
  return {
    id: 'v1',
    status: 'moving',
    lastSeen: '2026-10-07T10:00:30.000Z',
    position: { lat: 52.3, lon: 21.1, course: 95 },
    sensors: { speed: 64 },
    ...overrides,
  } as LiveVehicle;
}

describe('mergeLive', () => {
  it('moves the row to a newer streamed position, course and speed', () => {
    expect(mergeLive(row, live())).toMatchObject({
      status: 'moving',
      lat: 52.3,
      lng: 21.1,
      heading: 95,
      speed: 64,
      lastSeen: '2026-10-07T10:00:30.000Z',
    });
  });

  it('keeps a row position newer than the snapshot, but still takes its status', () => {
    const merged = mergeLive(row, live({ lastSeen: '2026-10-07T09:59:00.000Z' }));
    expect(merged).toMatchObject({ status: 'moving', lat: 52.2, lng: 21.0, heading: 10 });
  });

  it('ignores a snapshot with no usable position', () => {
    expect(mergeLive(row, live({ position: null }))).toMatchObject({ lat: 52.2, lng: 21.0 });
    expect(mergeLive(row, live({ position: { lat: 0, lon: 0, course: null } }))).toMatchObject({
      lat: 52.2,
      lng: 21.0,
    });
  });

  it('places a row that had no position at all', () => {
    const blank: FleetRow = { ...row, lat: null, lng: null, lastSeen: undefined };
    expect(mergeLive(blank, live())).toMatchObject({ lat: 52.3, lng: 21.1 });
  });
});
