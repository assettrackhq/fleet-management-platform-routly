import { describe, expect, it } from 'vitest';
import type { Vehicle, VehiclePosition } from '@/types';
import { countByStatus, hasFix, statusLabelKey, vehicleCaption, vehicleStatus } from './vehicle';

/**
 * Status is derived, not sent.
 *
 * Every screen used to read `vehicle.status`, a field the API has never
 * returned, so the whole fleet rendered as offline. These tests pin the
 * derivation the screens now depend on.
 */

const position = (over: Partial<VehiclePosition> = {}): VehiclePosition =>
  ({
    lat: 59.33,
    lon: 18.06,
    speed: 0,
    ignition: false,
    timestamp: new Date().toISOString(),
    ...over,
  }) as VehiclePosition;

const vehicle = (over: Partial<Vehicle> = {}): Vehicle =>
  ({
    id: 'veh_1',
    name: 'Truck 1',
    plateNumber: 'ABC 123',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }) as Vehicle;

describe('vehicleStatus', () => {
  it('is offline when the vehicle has never reported', () => {
    expect(vehicleStatus(vehicle())).toBe('offline');
  });

  it('follows the last position', () => {
    expect(vehicleStatus(vehicle({ lastPosition: position({ speed: 60 }) }))).toBe('moving');
    expect(vehicleStatus(vehicle({ lastPosition: position({ ignition: true }) }))).toBe('idle');
    expect(vehicleStatus(vehicle({ lastPosition: position() }))).toBe('parked');
  });

  /**
   * A trailer's tracker is often spliced into the tractor's ignition, so it
   * reports the tractor idling at a yard the trailer is parked in. Either way
   * an asset with no engine is at rest, never idling.
   */
  it('never idles an asset with no engine', () => {
    const towed = { assetClass: 'UNPOWERED' as const, lastPosition: position({ ignition: true }) };
    expect(vehicleStatus(vehicle(towed))).toBe('parked');
    expect(vehicleStatus(vehicle({ ...towed, lastPosition: position({ speed: 60 }) }))).toBe(
      'moving'
    );
  });

  it('is offline on a stale position', () => {
    const hourOld = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    expect(vehicleStatus(vehicle({ lastPosition: position({ timestamp: hourOld }) }))).toBe(
      'offline'
    );
  });
});

describe('statusLabelKey', () => {
  it('picks the towed vocabulary only for an asset with no engine', () => {
    expect(statusLabelKey('parked')).toBe('status.parked');
    expect(statusLabelKey('parked', 'POWERED')).toBe('status.parked');
    expect(statusLabelKey('parked', 'UNPOWERED')).toBe('statusTowed.parked');
  });
});

describe('hasFix', () => {
  it('rejects a missing position and the null island', () => {
    expect(hasFix(null)).toBe(false);
    expect(hasFix(undefined)).toBe(false);
    expect(hasFix(position({ lat: 0, lon: 0 }))).toBe(false);
    expect(hasFix(position())).toBe(true);
  });
});

describe('countByStatus', () => {
  it('counts every status, including the ones at zero', () => {
    const counts = countByStatus([
      vehicle({ id: 'a', lastPosition: position({ speed: 80 }) }),
      vehicle({ id: 'b', lastPosition: position({ ignition: true }) }),
      vehicle({ id: 'c' }),
    ]);

    expect(counts).toEqual({ moving: 1, idle: 1, parked: 0, offline: 1 });
  });
});

/**
 * Written for a fleet where a vehicle's name is its plate.
 * The demo names vehicles after their model, which hid the same fault by
 * repeating the model instead.
 */
describe('vehicleCaption', () => {
  const tanzanian = { name: 'T 003 GCB', plateNumber: 'T 003 GCB', brand: 'Scania', model: 'R500' };
  const polish = {
    name: 'Mercedes-Benz Actros 1851',
    plateNumber: 'WZ 4753I',
    brand: 'Mercedes-Benz',
    model: 'Actros 1851',
  };

  it('says nothing the title above it already said', () => {
    expect(vehicleCaption(tanzanian, tanzanian.name)).toBe('Scania R500');
    expect(vehicleCaption(polish, polish.name)).toBe('WZ 4753I');
  });

  it('collapses a name that is only the plate again', () => {
    expect(vehicleCaption({ name: 'T 956 ZRY', plateNumber: 'T 956 ZRY' })).toBe('T 956 ZRY');
  });

  it('keeps both when they are genuinely different', () => {
    expect(vehicleCaption({ name: 'Volvo FH16 750', plateNumber: 'WB 1285H' })).toBe(
      'Volvo FH16 750 · WB 1285H'
    );
  });

  it('leaves out what the vehicle does not have', () => {
    expect(vehicleCaption({ name: 'T 003 GCB', plateNumber: 'T 003 GCB' }, 'T 003 GCB')).toBe('');
  });
});
