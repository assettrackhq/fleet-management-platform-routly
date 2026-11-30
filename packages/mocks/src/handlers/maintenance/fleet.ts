import { vehicles } from '../../data';
import { plans } from './data';

/**
 * The vehicle a plan or record belongs to, as the API embeds it. Looked up in
 * the whole demo fleet: a plan made for the tenth truck names the tenth
 * truck, not whichever vehicle happens to come first.
 */
export function vehicleOf(vehicleId: string) {
  const vehicle = vehicles.find((row) => row.id === vehicleId);
  return {
    id: vehicleId,
    name: vehicle?.name ?? '',
    plateNumber: vehicle?.plateNumber ?? '',
  };
}

/**
 * What a vehicle's counters read now. The demo keeps one reading per vehicle
 * on its plans; a vehicle with none has never reported one, so null — the
 * backend says nothing rather than zero there.
 */
export function readingOf(vehicleId: string): {
  odometerKm: number | null;
  engineHours: number | null;
} {
  const sibling = plans.find((row) => row.vehicleId === vehicleId);
  return { odometerKm: sibling?.odometerKm ?? null, engineHours: sibling?.engineHours ?? null };
}
