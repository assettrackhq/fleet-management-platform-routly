import type { LiveVehicle } from '@/lib/api';
import { statesFor } from '@/lib/liveStates';
import { stateTokenHex } from '@/lib/stateAppearance';
import type { VehicleRow } from '@/lib/transformers';
import { statusColors } from './constants';

/** A unit as the map draws it: the list row, with the live snapshot where joined. */
export type MapVehicle = VehicleRow & { live?: LiveVehicle };

/**
 * Icon key and fill for a unit's marker.
 *
 * The highest-priority state flagged for the map decides the colour, so a
 * configured state ("Door open") repaints the marker with no code here. A unit
 * the snapshot has not reached yet keeps the status colour it always had.
 * Icons are keyed by colour token, not slug: two states sharing a colour share
 * an image.
 */
function markerOf(vehicle: MapVehicle): { key: string; color: string; stateCount: number } {
  const states = statesFor(vehicle.live, 'map');
  const primary = states[0];
  if (!primary) {
    const color = statusColors[vehicle.status] || statusColors.offline;
    return { key: vehicle.status, color, stateCount: 0 };
  }
  return {
    key: `state-${primary.color ?? 'none'}`,
    color: stateTokenHex(primary.color),
    stateCount: states.length,
  };
}

/** The GeoJSON the fleet layer draws, plus every icon it will ask for. */
export function vehicleFeatures(
  vehicles: MapVehicle[],
  selectedId: string | null | undefined
): { data: GeoJSON.FeatureCollection; icons: Map<string, string> } {
  const icons = new Map<string, string>();
  const features = vehicles.map((v) => {
    const marker = markerOf(v);
    icons.set(marker.key, marker.color);
    return {
      type: 'Feature' as const,
      properties: {
        id: v.id,
        name: v.name,
        plateNumber: v.plateNumber || '',
        status: v.status,
        speed: v.speed || 0,
        icon: marker.key,
        color: marker.color,
        // Read by the badge layer: more than one state on means "look closer".
        stateCount: marker.stateCount,
        selected: v.id === selectedId,
        // A parked vehicle keeps reporting its last course, which would leave a
        // confident arrow pointing somewhere it is not going.
        hasHeading: typeof v.heading === 'number' && v.status === 'moving',
        heading: v.heading ?? 0,
      },
      geometry: { type: 'Point' as const, coordinates: [v.lng as number, v.lat as number] },
    };
  });
  return { data: { type: 'FeatureCollection', features }, icons };
}
