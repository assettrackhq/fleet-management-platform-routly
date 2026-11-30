import type { Driver, DriverListItem, Vehicle } from '@/types';

/**
 * The roster with each driver's vehicles filled in from the fleet.
 *
 * `GET /v1/drivers` answers with a count of a driver's vehicles, not the
 * vehicles themselves — only the detail route carries those. The roster used
 * to read `driver.vehicles` anyway, so every driver showed as unassigned while
 * the fleet list beside it had the same people behind the wheel. The fleet
 * screen already holds every vehicle with its `driverId`, so the answer is
 * here without another request.
 */
export function withAssignedVehicles(drivers: DriverListItem[], vehicles: Vehicle[]): Driver[] {
  const byDriver = new Map<string, NonNullable<Driver['vehicles']>>();
  for (const vehicle of vehicles) {
    if (!vehicle.driverId) continue;
    const assigned = byDriver.get(vehicle.driverId) ?? [];
    assigned.push({
      id: vehicle.id,
      name: vehicle.name,
      plateNumber: vehicle.plateNumber,
      isActive: vehicle.isActive,
    });
    byDriver.set(vehicle.driverId, assigned);
  }
  return drivers.map((driver) => ({ ...driver, vehicles: byDriver.get(driver.id) ?? [] }));
}
