import { describe, expect, it } from 'vitest';
import { migrateFleetColumns } from './fleetColumns';

describe('migrateFleetColumns', () => {
  it('drops retired keys and appends the columns #90 added', () => {
    expect(migrateFleetColumns(['name', 'maxSpeed', 'place', 'sensor-speed', 'fuelUsed'])).toEqual([
      'name',
      'place',
      'coordinates',
      'speed',
      'driver',
    ]);
  });

  it('does not duplicate an added column the order already names', () => {
    expect(migrateFleetColumns(['name', 'driver', 'idleMinutes'])).toEqual([
      'name',
      'driver',
      'coordinates',
      'speed',
    ]);
  });

  it('leaves an order without retired keys alone, so a later choice to hide a column holds', () => {
    const stored = ['name', 'place'];
    expect(migrateFleetColumns(stored)).toBe(stored);
  });

  it('keeps an empty order meaning "all"', () => {
    expect(migrateFleetColumns([])).toEqual([]);
  });
});
