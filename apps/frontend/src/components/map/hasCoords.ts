/**
 * Whether a vehicle can be put on a map.
 *
 * (0, 0) is in the Atlantic off Ghana, and it is what a tracker sends before it
 * has a fix — so it is treated as "no position" rather than plotted as a fleet
 * of trucks at sea. Three copies of this predicate had drifted apart; this is
 * the only one.
 */
export function hasCoords<T extends { lat?: number | null; lng?: number | null }>(
  vehicle: T
): vehicle is T & { lat: number; lng: number } {
  return (
    typeof vehicle.lat === 'number' &&
    typeof vehicle.lng === 'number' &&
    Number.isFinite(vehicle.lat) &&
    Number.isFinite(vehicle.lng) &&
    vehicle.lat !== 0 &&
    vehicle.lng !== 0
  );
}
