import type { TelemetryRow } from 'fleet-telematics-engine';
import { describe, expect, it } from 'vitest';
import {
  availableChannels,
  readSensors,
  SENSOR_CHANNELS,
} from '../../../services/fleetStream/sensors.js';

/**
 * Every telemetry column defaults to 0, so "this vehicle has no fuel sensor"
 * and "this tank is empty" are the same stored byte. These are the rules that
 * pick between them; getting them wrong shows a fleet of vehicles at 0 V with
 * empty tanks, which reads as an outage rather than as missing hardware.
 */

function row(overrides: Partial<TelemetryRow> = {}): TelemetryRow {
  return {
    ident: 'dev-1',
    timestamp: '2026-08-26 10:00:00',
    lat: 59.33,
    lon: 18.06,
    speed: 0,
    course: 0,
    ignition: 0,
    fuel_level: 0,
    mileage: 0,
    altitude: 0,
    satellites: 0,
    hdop: 0,
    gsm_signal: 0,
    battery_voltage: 0,
    external_voltage: 0,
    ...overrides,
  };
}

describe('readSensors', () => {
  it('reports every channel as blank when the vehicle has never sent a position', () => {
    const values = readSensors(null, null);

    expect(Object.keys(values)).toEqual(SENSOR_CHANNELS.map((c) => c.key));
    expect(Object.values(values).every((v) => v === null)).toBe(true);
  });

  it('keeps a zero speed and a zero ignition, which are readings rather than silence', () => {
    const values = readSensors(row(), null);

    expect(values.speed).toBe(0);
    expect(values.ignition).toBe(false);
  });

  it('blanks an undeclared sensor sitting at zero', () => {
    const values = readSensors(row(), null);

    expect(values.fuelLevel).toBeNull();
    expect(values.batteryVoltage).toBeNull();
    expect(values.satellites).toBeNull();
  });

  it('keeps a zero once the vehicle declares the sensor', () => {
    const values = readSensors(row(), { fuel: { source: 'can.fuel.level', type: 'liters' } });

    expect(values.fuelLevel).toBe(0);
  });

  it('keeps any non-zero value, declared or not', () => {
    const values = readSensors(row({ fuel_level: 42.5, battery_voltage: 3.94 }), null);

    expect(values.fuelLevel).toBe(42.5);
    expect(values.batteryVoltage).toBe(3.94);
  });

  it('blanks a declared sensor the store has no value for', () => {
    // ClickHouse's latest-position view carries no voltages; a declared sensor
    // must not turn that absence into a 0 V reading.
    const values = readSensors(row({ external_voltage: null }), {
      externalVoltage: { source: 'external.powersource.voltage', unit: 'v' },
    });

    expect(values.externalVoltage).toBeNull();
  });

  it('renders ignition as a boolean, not the stored integer', () => {
    expect(readSensors(row({ ignition: 1 }), null).ignition).toBe(true);
    expect(readSensors(row({ ignition: 1 }), null, 'UNPOWERED').ignition).toBeNull();
  });

  it('reads no ignition for a trailer, even one wired into the tractor', () => {
    const values = readSensors(row({ ignition: 1, speed: 40 }), null, 'UNPOWERED');

    expect(values.ignition).toBeNull();
    expect(values.speed).toBe(40);
  });
});

describe('availableChannels', () => {
  it('offers only the channels some vehicle in the fleet actually reports', () => {
    const fleet = [readSensors(row({ fuel_level: 30 }), null), readSensors(row(), null)];

    const keys = availableChannels(fleet).map((c) => c.key);

    expect(keys).toContain('fuelLevel');
    expect(keys).toContain('speed');
    expect(keys).not.toContain('batteryVoltage');
  });

  it('preserves the declared order so a column picker does not reshuffle itself', () => {
    const all = availableChannels([
      readSensors(
        row({
          speed: 10,
          fuel_level: 1,
          mileage: 1,
          external_voltage: 1,
          battery_voltage: 1,
          gsm_signal: 1,
          satellites: 1,
          hdop: 1,
          altitude: 1,
        }),
        null
      ),
    ]);

    expect(all.map((c) => c.key)).toEqual(SENSOR_CHANNELS.map((c) => c.key));
  });

  it('offers nothing for a fleet that has never reported', () => {
    expect(availableChannels([readSensors(null, null)])).toEqual([]);
  });
});
