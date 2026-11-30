/**
 * One row per driver, from the same endpoint the units table reads.
 *
 * Both halves come from paged walks over complete endpoints, not from a roster
 * (capped at 200) and open intervals (capped at 500) fetched separately — a
 * fleet past either cap would silently lose rows. The only join is this pure
 * one: the current unit per driver, from each vehicle's `currentDriver`.
 */

export interface DriverPivotInput {
  id: string;
  name: string;
}

export interface PivotVehicleInput {
  id: string;
  name: string;
  currentDriver?: {
    id: string;
    since: string | null;
    source: 'DEVICE_KEY' | 'MANUAL';
  } | null;
}

export interface DriverPivotRow {
  driverId: string;
  driverName: string;
  vehicleId: string | null;
  vehicleName: string | null;
  /** When the current stint began. */
  since: string | null;
  source: 'DEVICE_KEY' | 'MANUAL' | null;
}

export function buildDriverRows(
  drivers: DriverPivotInput[],
  vehicles: PivotVehicleInput[]
): DriverPivotRow[] {
  const currentByDriver = new Map<
    string,
    {
      vehicleId: string;
      vehicleName: string;
      since: string | null;
      source: DriverPivotRow['source'];
    }
  >();
  for (const vehicle of vehicles) {
    const current = vehicle.currentDriver;
    // One driver can hold two units at once — the one-open-interval rule is
    // per vehicle, not per driver — and this view has one row each, so the
    // first unit wins. The fleet arrives in name order from a paged walk that
    // concatenates in page order, so "first" is the same unit every time
    // rather than whichever response landed first.
    if (!current || currentByDriver.has(current.id)) continue;
    currentByDriver.set(current.id, {
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      since: current.since,
      source: current.source,
    });
  }

  return drivers.map((driver) => {
    const current = currentByDriver.get(driver.id);
    return {
      driverId: driver.id,
      driverName: driver.name,
      vehicleId: current?.vehicleId ?? null,
      vehicleName: current?.vehicleName ?? null,
      since: current?.since ?? null,
      source: current?.source ?? null,
    };
  });
}
