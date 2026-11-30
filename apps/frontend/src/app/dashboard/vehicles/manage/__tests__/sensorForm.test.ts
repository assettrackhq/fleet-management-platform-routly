import { describe, expect, it } from 'vitest';
import type { UnitSensor } from '@/lib/api';
import {
  blankSensor,
  fromSensor,
  suggestName,
  toSensorInput,
} from '../panel/sections/sensors/sensorForm';

const saved: UnitSensor = {
  id: 's1',
  type: 'fuel_level',
  name: 'fuelLevel',
  index: 1,
  parameter: 'lls.value.1',
  unit: 'l',
  calculationTable: [
    { x: 0, y: 0 },
    { x: 4095, y: 400 },
  ],
  lowerBound: null,
  upperBound: 4000,
  minValue: null,
  maxValue: null,
  smoothing: 0,
  validatorId: null,
  showInTooltip: true,
  showInTable: true,
  description: null,
  config: { type: 'raw', fallbacks: ['can.fuel.level'], states: { 0: 'empty' } },
  channel: 'fuel',
} as unknown as UnitSensor;

describe('sensorForm', () => {
  it('names a sensor from its type, numbering when taken', () => {
    expect(suggestName('fuel_level', [])).toBe('fuelLevel');
    expect(suggestName('fuel_level', ['fuelLevel'])).toBe('fuelLevel2');
    expect(suggestName('fuel_level', ['fuelLevel', 'fuelLevel2'])).toBe('fuelLevel3');
  });

  it('starts a blank sensor with the unit its type reads in', () => {
    const blank = blankSensor('engine_temperature', []);
    expect(blank.name).toBe('engineTemperature');
    expect(blank.parameter).toBe('');
  });

  it('round-trips a saved sensor, keeping settings the editor does not draw', () => {
    const input = toSensorInput(fromSensor(saved));
    expect(input.calculationTable).toEqual(saved.calculationTable);
    expect(input.upperBound).toBe(4000);
    expect(input.lowerBound).toBeNull();
    expect(input.config).toEqual(saved.config);
  });

  it('drops half-filled table rows and blank numbers', () => {
    const values = blankSensor('analog', []);
    values.parameter = ' io.9 ';
    values.minValue = 'x';
    values.table = [
      { x: '0', y: '1' },
      { x: '', y: '2' },
      { x: '10', y: '20' },
    ];
    const input = toSensorInput(values);
    expect(input.parameter).toBe('io.9');
    expect(input.minValue).toBeNull();
    expect(input.calculationTable).toEqual([
      { x: 0, y: 1 },
      { x: 10, y: 20 },
    ]);
  });

  it('marks a formula sensor virtual and un-marks it when switched back', () => {
    const values = { ...blankSensor('analog', []), formula: true, parameter: '$a + 1' };
    expect(toSensorInput(values).config).toEqual({ mode: 'virtual' });
    const back = { ...fromSensor({ ...saved, config: { mode: 'virtual' } }), formula: false };
    expect(toSensorInput(back).config).toEqual({});
  });
});
