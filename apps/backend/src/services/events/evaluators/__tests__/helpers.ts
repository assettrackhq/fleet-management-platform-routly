import type { NormalizedMessage } from '../../../../types/index.js';

/**
 * Build a NormalizedMessage for evaluator tests. Override any field as needed.
 */
export function makeMessage(overrides: Partial<NormalizedMessage> = {}): NormalizedMessage {
  return {
    deviceId: 'device-1',
    ident: 'ident-1',
    timestamp: new Date('2026-01-01T00:00:00.000Z'),
    lat: null,
    lon: null,
    altitude: null,
    speed: null,
    course: null,
    satellites: null,
    hdop: null,
    positionValid: true,
    ignition: null,
    movement: null,
    gsmSignal: null,
    batteryVoltage: null,
    externalVoltage: null,
    fuelLevel: null,
    mileage: null,
    rawData: {},
    ...overrides,
  };
}

/** Seconds offset helper from a base ISO time. */
export function atSeconds(base: string, seconds: number): Date {
  return new Date(new Date(base).getTime() + seconds * 1000);
}
