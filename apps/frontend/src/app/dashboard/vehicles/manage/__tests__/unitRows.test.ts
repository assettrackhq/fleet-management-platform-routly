import { describe, expect, it } from 'vitest';
import { toVehiclePatch } from '@/components/vehicles/validation';
import type { UnitRow } from '../panel/types';
import { matchesSearch, sortUnits } from '../table/unitFields';

const row = (patch: Partial<UnitRow>) =>
  ({ id: 'v', name: 'A', plateNumber: 'P', isActive: true, ...patch }) as UnitRow;

describe('sortUnits', () => {
  const units = [
    row({ id: '1', name: 'Van 10', lastPosition: null }),
    row({ id: '2', name: 'Van 9', lastPosition: { timestamp: '2026-10-15T10:00:00Z' } as never }),
    row({ id: '3', name: 'Truck', lastPosition: { timestamp: '2026-10-15T09:00:00Z' } as never }),
  ];

  it('orders names as a person reads them', () => {
    const sorted = sortUnits(units, { field: 'name', direction: 'asc' });
    expect(sorted.map((unit) => unit.name)).toEqual(['Truck', 'Van 9', 'Van 10']);
  });

  it('keeps a unit that never reported last in either direction', () => {
    for (const direction of ['asc', 'desc'] as const) {
      const sorted = sortUnits(units, { field: 'lastMessage', direction });
      expect(sorted.at(-1)?.id).toBe('1');
    }
  });
});

describe('matchesSearch', () => {
  it('finds a unit by IMEI, group or driver as well as name and plate', () => {
    const unit = row({
      ident: '356938035643809',
      group: { id: 'g', name: 'Cold chain' } as never,
      driver: { id: 'd', name: 'Anna Nowak' } as never,
    });
    expect(matchesSearch(unit, '5643809')).toBe(true);
    expect(matchesSearch(unit, 'cold')).toBe(true);
    expect(matchesSearch(unit, 'nowak')).toBe(true);
    expect(matchesSearch(unit, 'warsaw')).toBe(false);
  });
});

describe('toVehiclePatch', () => {
  it('sends empty fields as null, keeps booleans, and reads a speed limit of 0 as none', () => {
    expect(
      toVehiclePatch({
        notes: '',
        isActive: false,
        speedLimit: 0,
        registrationExpiry: '2027-01-31',
      })
    ).toEqual({ notes: null, isActive: false, speedLimit: null, registrationExpiry: '2027-01-31' });
  });
});
