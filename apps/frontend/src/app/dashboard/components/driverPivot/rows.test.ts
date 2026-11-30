import { describe, expect, it } from 'vitest';
import { buildDriverRows } from './rows';

/**
 * One row per driver, from the vehicles endpoint — no separate capped fetch.
 *
 * The pivot used to join a 200-capped roster with a 500-capped interval list,
 * and a fleet past either cap silently lost rows. The join below runs over
 * complete paged walks; these generate past both caps and assert nothing is
 * dropped.
 */
function drivers(count: number) {
  return Array.from({ length: count }, (_, i) => ({ id: `drv-${i}`, name: `Driver ${i}` }));
}

function vehicles(count: number, driverCount: number) {
  return Array.from({ length: count }, (_, i) => {
    const mod = i % 4;
    if (mod === 0) {
      const driver = (i * 7) % driverCount;
      return {
        id: `veh-${i}`,
        name: `Truck ${i}`,
        currentDriver: {
          id: `drv-${driver}`,
          since: `2026-10-07T0${i % 10}:00:00.000Z`,
          source: (i % 2 === 0 ? 'DEVICE_KEY' : 'MANUAL') as 'DEVICE_KEY' | 'MANUAL',
        },
      };
    }
    if (mod === 1) {
      const driver = (i * 7) % driverCount;
      return {
        id: `veh-${i}`,
        name: `Truck ${i}`,
        currentDriver: {
          id: `drv-${driver}`,
          since: null,
          source: 'MANUAL' as const,
        },
      };
    }
    return { id: `veh-${i}`, name: `Truck ${i}`, currentDriver: null };
  });
}

describe('buildDriverRows', () => {
  it('keeps every driver past the old 200/500 caps', () => {
    const rows = buildDriverRows(drivers(250), vehicles(600, 250));

    expect(rows).toHaveLength(250);
    expect(rows.map((row) => row.driverId)).toEqual(drivers(250).map((d) => d.id));
  });

  it('reads the current unit, stint and source off the vehicle', () => {
    const rows = buildDriverRows(
      [{ id: 'drv-1', name: 'Anna' }],
      [
        {
          id: 'veh-9',
          name: 'Truck 9',
          currentDriver: { id: 'drv-1', since: '2026-10-07T06:00:00.000Z', source: 'DEVICE_KEY' },
        },
      ]
    );

    expect(rows).toEqual([
      {
        driverId: 'drv-1',
        driverName: 'Anna',
        vehicleId: 'veh-9',
        vehicleName: 'Truck 9',
        since: '2026-10-07T06:00:00.000Z',
        source: 'DEVICE_KEY',
      },
    ]);
  });

  it('leaves undriven rows empty rather than inventing a unit', () => {
    const rows = buildDriverRows([{ id: 'drv-1', name: 'Anna' }], []);

    expect(rows).toEqual([
      {
        driverId: 'drv-1',
        driverName: 'Anna',
        vehicleId: null,
        vehicleName: null,
        since: null,
        source: null,
      },
    ]);
  });
});
