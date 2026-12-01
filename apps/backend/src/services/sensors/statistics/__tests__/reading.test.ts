import type { SensorRow } from 'fleet-telematics-engine';
import { describe, expect, it } from 'vitest';
import { statSourceFor } from '../reading.js';

const row = (over: Partial<SensorRow>): SensorRow => ({
  id: over.name ?? 'id',
  type: 'analog',
  name: 'sensor',
  index: 1,
  parameter: 'param',
  unit: null,
  calculationTable: [],
  lowerBound: null,
  upperBound: null,
  minValue: null,
  maxValue: null,
  validatorId: null,
  config: {},
  ...over,
});

describe('statSourceFor', () => {
  it('reads a channel sensor from its typed column, in the column unit', () => {
    const rows = [row({ type: 'fuel_level', name: 'fuelLevel', unit: '%' })];
    expect(statSourceFor(rows, 'fuel_level')).toEqual({
      reading: { source: { column: 'fuel_level' }, kind: 'measurement', scale: 1, offset: 0 },
      unit: 'L',
    });
    expect(
      statSourceFor([row({ type: 'ignition', name: 'ignition' })], 'ignition')?.reading
    ).toMatchObject({
      source: { column: 'ignition' },
      kind: 'digital',
    });
  });

  it('reads any other sensor from its definition, first of its type', () => {
    const rows = [
      row({ id: 'b', type: 'temperature', name: 'rear', index: 2, parameter: 'io_2' }),
      row({
        id: 'a',
        type: 'temperature',
        name: 'front',
        index: 1,
        parameter: 'io_1',
        unit: '°F',
        calculationTable: [{ x: 0, y: 32 }],
        upperBound: 500,
        config: { mode: 'measurement', scale: 0.1, fallbacks: ['io_9'] },
      }),
    ];
    expect(statSourceFor(rows, 'temperature')).toEqual({
      reading: {
        source: { sensors: ['io_1', 'io_9'] },
        kind: 'measurement',
        scale: 0.1,
        offset: 0,
        calibration: [{ raw: 0, value: 32 }],
        upper: 500,
      },
      unit: '°F',
    });
  });

  it('carries a door bit and its inversion, and a validator it can read', () => {
    const rows = [
      row({ id: 'ign', type: 'ignition', name: 'ignition' }),
      row({
        type: 'door',
        name: 'door',
        parameter: 'din',
        validatorId: 'ign',
        config: { bit: 3, invert: true },
      }),
    ];
    expect(statSourceFor(rows, 'door')?.reading).toEqual({
      source: { sensors: ['din'] },
      kind: 'digital',
      scale: 1,
      offset: 0,
      bit: 3,
      invert: true,
      validator: { source: { column: 'ignition' }, kind: 'digital', scale: 1, offset: 0 },
    });
  });

  it('has no reading for what SQL cannot evaluate, or a sensor the unit lacks', () => {
    const virtual = row({
      type: 'fuel_consumed',
      name: 'burnt',
      parameter: '$a + 1',
      config: { mode: 'virtual' },
    });
    expect(statSourceFor([virtual], 'fuel_consumed')).toBeNull();
    const validated = row({ type: 'rpm', name: 'rpm', validatorId: 'v' });
    expect(statSourceFor([virtual, { ...validated }, { ...virtual, id: 'v' }], 'rpm')).toBeNull();
    expect(statSourceFor([], 'door')).toBeNull();
  });
});
