import {
  type AssetClass,
  deriveVehicleStatus,
  VehicleStatusColors,
} from '@routly/shared/telemetry';
import type { Vehicle, VehiclePosition, VehicleStatus } from '@/types';

/**
 * What the screens need to know about a vehicle that the API does not send.
 *
 * A vehicle response has no `status` field — it carries its last position, and
 * status follows from that. Reading `vehicle.status` gets undefined, so the
 * whole fleet would render as offline. The rule itself lives in
 * `@routly/shared`, shared with the web app and the API.
 */

// The labels are not re-exported: `@routly/shared` describes the API, not
// the interface, and these four words are translated like everything else.
export { VehicleStatusColors };

export function vehicleStatus(
  vehicle: Pick<Vehicle, 'lastPosition' | 'assetClass'>
): VehicleStatus {
  return deriveVehicleStatus(vehicle.lastPosition ?? null, { assetClass: vehicle.assetClass });
}

/**
 * Which word to put on a status, given what kind of asset is wearing it.
 *
 * `@routly/shared` has the English of this and the API has the values; these
 * are the translated labels, so the choice of table has to happen here. A
 * trailer is "at rest", not "parked", and never "idling" — the derivation will
 * not produce `idle` for one, but a tracker spliced into the tractor's
 * ignition can still send a row that says so.
 */
export function statusLabelKey(
  status: VehicleStatus,
  assetClass?: AssetClass
): `${'status' | 'statusTowed'}.${VehicleStatus}` {
  return `${assetClass === 'UNPOWERED' ? 'statusTowed' : 'status'}.${status}`;
}

export function statusColor(status: VehicleStatus): string {
  return VehicleStatusColors[status];
}

/**
 * How to name a vehicle underneath something that has already named it.
 *
 * Joining these by hand — `name · plateNumber` here,
 * `plateNumber · model` there — reads well only when a fleet gives its
 * vehicles names. Where the name *is* the plate, the fleet list reads
 * "T 003 GCB / T 003 GCB · Scania R500" and a trip reads
 * "T 956 ZRY · T 956 ZRY". A demo that names vehicles after their
 * model shows the model twice instead.
 *
 * So: say each distinct thing once, and never repeat what the line above
 * already said.
 *
 * @param exclude what the title already shows, usually the vehicle's name.
 */
export function vehicleCaption(
  vehicle: {
    name?: string | null;
    plateNumber?: string | null;
    brand?: string | null;
    model?: string | null;
  },
  exclude?: string
): string {
  const model = [vehicle.brand, vehicle.model].filter(Boolean).join(' ');
  const parts = [vehicle.name, vehicle.plateNumber, model].filter(Boolean) as string[];
  return [...new Set(parts)].filter((part) => part !== exclude).join(' · ');
}

/** A position only counts if the tracker had a fix. */
export function hasFix(position?: VehiclePosition | null): position is VehiclePosition {
  if (!position) return false;
  if (!Number.isFinite(position.lat) || !Number.isFinite(position.lon)) return false;
  return !(position.lat === 0 && position.lon === 0);
}

export function countByStatus(vehicles: Vehicle[]): Record<VehicleStatus, number> {
  const counts: Record<VehicleStatus, number> = { moving: 0, idle: 0, parked: 0, offline: 0 };
  for (const vehicle of vehicles) counts[vehicleStatus(vehicle)] += 1;
  return counts;
}
