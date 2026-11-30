import { describe, expect, it } from 'vitest';
import type { Driver, Vehicle } from '@/types';
import { withAssignedVehicles } from './roster';

const driver = (id: string): Driver => ({ id, name: `Driver ${id}`, isActive: true }) as Driver;
const vehicle = (id: string, driverId: string | null): Vehicle =>
  ({ id, name: `Van ${id}`, plateNumber: `ABC-${id}`, driverId }) as Vehicle;

/**
 * The list route sends `vehicleCount`, never `vehicles`; the roster card reads
 * `vehicles[0]`. Without the fleet filling it in, every driver is unassigned.
 */
describe('withAssignedVehicles', () => {
  it('gives each driver the vehicles the fleet says they drive', () => {
    const [anna, bo] = withAssignedVehicles(
      [driver('d1'), driver('d2')],
      [vehicle('v1', 'd1'), vehicle('v2', null), vehicle('v3', 'd1')]
    );
    expect(anna.vehicles).toEqual([
      { id: 'v1', name: 'Van v1', plateNumber: 'ABC-v1' },
      { id: 'v3', name: 'Van v3', plateNumber: 'ABC-v3' },
    ]);
    expect(bo.vehicles).toEqual([]);
  });

  it('leaves the rest of the row as it came', () => {
    const [row] = withAssignedVehicles([driver('d1')], []);
    expect(row).toMatchObject({ id: 'd1', name: 'Driver d1', isActive: true });
  });
});
