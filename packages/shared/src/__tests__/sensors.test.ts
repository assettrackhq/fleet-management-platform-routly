import { describe, expect, it } from 'vitest';
import { CreateSensorSchema, SensorTemplateSchema, UpdateSensorSchema } from '../types/sensors.js';
import { CHANNEL_TYPES, isFuelTankSensor, SENSOR_TYPES } from '../types/sensorTypes.js';

describe('sensor type catalogue', () => {
  it('maps every channel to a type that fills that channel', () => {
    for (const [channel, type] of Object.entries(CHANNEL_TYPES)) {
      expect(SENSOR_TYPES[type]).toMatchObject({ channel });
    }
  });
});

describe('isFuelTankSensor', () => {
  it('takes a fuel level sensor, or a value measured in litres', () => {
    expect(isFuelTankSensor({ type: 'fuel_level', unit: null })).toBe(true);
    expect(isFuelTankSensor({ type: 'analog', unit: 'L', config: { mode: 'measurement' } })).toBe(
      true
    );
    expect(isFuelTankSensor({ type: 'analog', unit: 'l', config: {} })).toBe(true);
  });

  it('refuses anything else, however it is named', () => {
    expect(isFuelTankSensor({ type: 'fuel_consumed', unit: 'L' })).toBe(false);
    expect(isFuelTankSensor({ type: 'analog', unit: 'V', config: {} })).toBe(false);
    expect(isFuelTankSensor({ type: 'analog', unit: 'L', config: { mode: 'state' } })).toBe(false);
  });
});

describe('CreateSensorSchema', () => {
  it('rejects a type outside the catalogue', () => {
    const result = CreateSensorSchema.safeParse({ type: 'custom', name: 'x', parameter: 'io_1' });
    expect(result.success).toBe(false);
  });

  it('rejects a name an expression cannot spell', () => {
    const result = CreateSensorSchema.safeParse({
      type: 'door',
      name: '1st door',
      parameter: 'din',
    });
    expect(result.success).toBe(false);
  });

  it('keeps settings it does not know, so an old mapping survives a round trip', () => {
    const parsed = CreateSensorSchema.parse({
      type: 'fuel_level',
      name: 'fuelLevel',
      parameter: 'can.fuel.level',
      config: { type: 'percent', vendorFlag: 3 },
    });
    expect(parsed.config).toEqual({ type: 'percent', vendorFlag: 3 });
  });
});

describe('UpdateSensorSchema', () => {
  it('does not accept a new type', () => {
    expect(UpdateSensorSchema.parse({ type: 'rpm', name: 'a' })).toEqual({ name: 'a' });
  });
});

describe('SensorTemplateSchema', () => {
  it('rejects two entries with one name', () => {
    const entry = { type: 'door', name: 'door', parameter: 'din' };
    expect(SensorTemplateSchema.safeParse([entry, entry]).success).toBe(false);
  });
});
