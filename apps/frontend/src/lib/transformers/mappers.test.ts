import { describe, expect, it } from 'vitest';
import type { EventResponse, VehicleResponse } from '../api/types';
import { transformEvent, transformVehicle } from './mappers';

const baseVehicle: VehicleResponse = {
  id: 'ckv123',
  customFields: {},
  name: 'Truck 1',
  plateNumber: 'ABC-123',
  isActive: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
};

function makeVehicleResponse(overrides: Partial<VehicleResponse>): VehicleResponse {
  return { ...baseVehicle, ...overrides };
}

describe('transformVehicle', () => {
  const freshTimestamp = new Date(Date.now() - 2 * 60 * 1000).toISOString();

  it('marks vehicles without position as offline', () => {
    const result = transformVehicle(makeVehicleResponse({ lastPosition: null }));

    expect(result.status).toBe('offline');
    expect(result.lat).toBeNull();
    expect(result.lng).toBeNull();
    expect(result.speed).toBeNull();
  });

  /**
   * A trailer's tracker is commonly spliced into the tractor's ignition, so it
   * reports the tractor running while the trailer stands in a yard. Idling
   * takes an engine, and the row has to say the trailer is stopped.
   */
  it('never idles an asset with no engine of its own', () => {
    const standing = {
      lat: 40,
      lon: -74,
      speed: 0,
      course: 0,
      timestamp: freshTimestamp,
      ignition: true,
      fuelLevel: null,
    };

    expect(transformVehicle(makeVehicleResponse({ lastPosition: standing })).status).toBe('idle');

    const towed = transformVehicle(
      makeVehicleResponse({ assetClass: 'UNPOWERED', lastPosition: standing })
    );
    expect(towed.status).toBe('stopped');
    expect(towed.assetClass).toBe('UNPOWERED');
  });

  it('maps moving vehicles with valid position and speed', () => {
    const result = transformVehicle(
      makeVehicleResponse({
        lastPosition: {
          lat: 40,
          lon: -74,
          speed: 20,
          course: 90,
          timestamp: freshTimestamp,
          ignition: true,
          fuelLevel: 42,
        },
      })
    );

    expect(result.status).toBe('moving');
    expect(result.speed).toBe(20);
    expect(result.lat).toBe(40);
    expect(result.lng).toBe(-74);
    expect(result.fuel).toBe(42);
  });

  it('describes the vehicle by make and model, not by make alone', () => {
    expect(
      transformVehicle(makeVehicleResponse({ brand: 'Volvo', model: 'FH16' })).makeAndModel
    ).toBe('Volvo FH16');
    expect(transformVehicle(makeVehicleResponse({ brand: 'Krone' })).makeAndModel).toBe('Krone');
    expect(transformVehicle(makeVehicleResponse({})).makeAndModel).toBeUndefined();
  });
});

describe('transformEvent', () => {
  it('maps event details into frontend-friendly fields', () => {
    // For END events, timestamp is the END time, startTimestamp is stored in data
    const apiEvent: EventResponse = {
      id: 'cke1',
      vehicleId: 'ckv123',
      type: 'SPEEDING_END',
      timestamp: '2024-01-01T00:01:15Z', // END time (when event was detected)
      lat: 40,
      lon: -74,
      data: {
        duration: 75,
        maxSpeed: 110,
        threshold: 90,
        endSpeed: 80,
        startTimestamp: '2024-01-01T00:00:00Z', // START time stored in data
      },
      createdAt: '2024-01-01T00:01:15Z',
    };

    const result = transformEvent(apiEvent);

    expect(result.type).toBe('SPEEDING_END');
    expect(result.data?.duration).toBe(75);
    expect(result.data?.maxSpeed).toBe(110);
    expect(result.data?.limit).toBe(90);
    expect(result.data?.speed).toBe(80);
  });
});

describe('transformEvent — trigger-engine payloads', () => {
  const apiEvent = (type: string, data: Record<string, unknown>) =>
    ({
      id: 'e1',
      vehicleId: 'v1',
      type,
      timestamp: '2026-08-13T14:51:35.000Z',
      data,
      createdAt: '2026-08-13T14:56:20.765Z',
    }) as never;

  it('keeps the length of a Parking event', () => {
    // The calculators call it `duration`; the configurable engine calls it
    // `durationSeconds`. This whitelist knew only the first, so Parking, Stop
    // and Engine Hours reached the UI stripped of their length and rendered as
    // a bare "Parked".
    const event = transformEvent(apiEvent('PARKING', { durationSeconds: 3600, minDuration: 300 }));
    expect(event.data?.durationSeconds).toBe(3600);
  });

  it('still reads the calculators own `duration` field', () => {
    const event = transformEvent(apiEvent('TRIP_END', { duration: 1140, distance: 1.6 }));
    expect(event.data?.duration).toBe(1140);
    expect(event.data?.distance).toBe(1.6);
  });

  it('carries the value and threshold a Low Fuel alert is about', () => {
    const event = transformEvent(apiEvent('LOW_FUEL', { value: 9, threshold: 15 }));
    expect(event.data?.value).toBe(9);
    expect(event.data?.threshold).toBe(15);
  });
});

describe('transformVehicle — current driver', () => {
  it('passes the assignment through with its source', () => {
    const result = transformVehicle(
      makeVehicleResponse({
        driverId: 'drv-static',
        driver: { id: 'drv-static', name: 'Boris', isActive: true },
        currentDriver: {
          id: 'drv-key',
          name: 'Anna',
          since: '2026-10-07T06:00:00.000Z',
          source: 'DEVICE_KEY',
        },
      })
    );

    // The static pairing stays where keyed lookups expect it; the live answer
    // travels beside it rather than overwriting it.
    expect(result.driver).toBe('Boris');
    expect(result.driverId).toBe('drv-static');
    expect(result.currentDriver).toEqual({
      id: 'drv-key',
      name: 'Anna',
      since: '2026-10-07T06:00:00.000Z',
      source: 'DEVICE_KEY',
    });
  });

  it('is null when nobody drives and nothing is paired', () => {
    const result = transformVehicle(makeVehicleResponse({}));

    expect(result.currentDriver).toBeNull();
  });
});
