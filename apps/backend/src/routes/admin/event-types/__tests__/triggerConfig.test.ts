import { parseTriggerConfig, type TriggerType } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { storedTriggerConfig, triggerConfigSchema } from '../triggerConfig.js';

/** A full config of every trigger type, every optional key set. */
const FULL: Record<TriggerType, Record<string, unknown>> = {
  THRESHOLD: { field: 'speed', operator: 'gt', value: 90, unit: 'km/h' },
  RANGE: { field: 'speed', min: 10, max: 20, inRange: false, unit: 'km/h' },
  DURATION: {
    condition: { field: 'ignition', operator: 'eq', value: 1 },
    minDuration: 60,
    maxDuration: 600,
  },
  GEOFENCE: { geofenceId: 'gf-1', mode: 'outside', minDwell: 30 },
  SENSOR_VALUE: { sensor: 'temperature', operator: 'lte', value: -18 },
  SENSOR_LEAP: { sensor: 'fuel_level', direction: 'decrease', minChange: 10, maxInterval: 300 },
  DIGITAL_INPUT: { inputNumber: 2, triggerOn: 'change' },
  EXPRESSION: { expression: 'load > 5', variables: { load: 'can.axle.load' } },
};

describe('trigger config on the event type routes', () => {
  // The route's union keeps the first member that matches: a valid config
  // must match its own, or keys of its shape are gone before the type check.
  it.each(Object.entries(FULL))('lets a full %s config through the union whole', (_, config) => {
    expect(triggerConfigSchema.parse(config)).toEqual(config);
  });

  it.each(Object.entries(FULL) as [TriggerType, Record<string, unknown>][])(
    'stores a %s config as its own shape reads it',
    (type, config) => {
      expect(storedTriggerConfig(type, config)).toEqual(parseTriggerConfig(type, config).data);
    }
  );

  it('refuses a config shaped for another trigger type', () => {
    expect(() => storedTriggerConfig('THRESHOLD', FULL.RANGE)).toThrow(/THRESHOLD/);
    expect(() => storedTriggerConfig('SENSOR_LEAP', FULL.SENSOR_VALUE)).toThrow(/SENSOR_LEAP/);
  });

  it('fills the defaults the shape declares', () => {
    expect(storedTriggerConfig('DIGITAL_INPUT', { inputNumber: 1 })).toEqual({
      inputNumber: 1,
      triggerOn: 'on',
    });
  });
});
