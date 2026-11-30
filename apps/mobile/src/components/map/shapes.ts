import { hasFix, vehicleStatus } from '@/lib/vehicle';
import type { Geofence, GeofenceDetail, TrackPoint, Vehicle } from '@/types';

/**
 * The GeoJSON the map draws.
 *
 * Kept apart from the component so the coordinate order — MapLibre wants
 * `[lon, lat]`, the API returns `lat` and `lon` — is stated in one place.
 */

export function vehiclesToGeoJson(vehicles: Vehicle[], selectedVehicleId?: string) {
  return {
    type: 'FeatureCollection' as const,
    features: vehicles
      .filter((vehicle) => hasFix(vehicle.lastPosition))
      .map((vehicle) => ({
        type: 'Feature' as const,
        id: vehicle.id,
        properties: {
          id: vehicle.id,
          name: vehicle.name,
          status: vehicleStatus(vehicle),
          isSelected: vehicle.id === selectedVehicleId,
        },
        geometry: {
          type: 'Point' as const,
          coordinates: [vehicle.lastPosition!.lon, vehicle.lastPosition!.lat],
        },
      })),
  };
}

/**
 * Just the vehicles whose direction means something, as their own collection.
 *
 * The heading arrows were a layer over the marker source with a filter on a
 * `hasHeading` property, and the filter was ignored — every marker got an
 * arrow, including the parked ones, which still report whatever course they
 * last had. Selecting the features here instead of asking the layer to is one
 * fewer thing to be wrong about.
 */
export function headingToGeoJson(vehicles: Vehicle[]) {
  return {
    type: 'FeatureCollection' as const,
    features: vehicles
      .filter(
        (vehicle) =>
          hasFix(vehicle.lastPosition) &&
          vehicleStatus(vehicle) === 'moving' &&
          typeof vehicle.lastPosition!.course === 'number'
      )
      .map((vehicle) => ({
        type: 'Feature' as const,
        id: `${vehicle.id}-heading`,
        properties: { course: vehicle.lastPosition!.course },
        geometry: {
          type: 'Point' as const,
          coordinates: [vehicle.lastPosition!.lon, vehicle.lastPosition!.lat],
        },
      })),
  };
}

/** A track needs two points to be a line; one is just a dot. */
export function trackToGeoJson(track?: Pick<TrackPoint, 'lat' | 'lon'>[]) {
  if (!track || track.length < 2) return null;
  return {
    type: 'Feature' as const,
    properties: {},
    geometry: {
      type: 'LineString' as const,
      coordinates: track.map((point) => [point.lon, point.lat]),
    },
  };
}

/**
 * A circular zone, as a polygon.
 *
 * MapLibre's circle layer sizes its circles in screen pixels, so a zone drawn
 * with it would stay the same size as the map is zoomed and cover a different
 * amount of ground at every scale — which is the one thing a geofence must not
 * do. Approximating the circle as a ring of points puts it on the ground
 * instead, where the radius means what it says.
 *
 * Longitude degrees shrink towards the poles, hence the cosine: without it a
 * zone in Warsaw comes out visibly oval.
 */
const EARTH_RADIUS_M = 6_378_137;
const CIRCLE_STEPS = 48;

function circleToRing(lat: number, lon: number, radiusMeters: number): number[][] {
  const latRadians = (lat * Math.PI) / 180;
  const dLat = (radiusMeters / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLon = dLat / Math.cos(latRadians);

  const ring: number[][] = [];
  for (let step = 0; step <= CIRCLE_STEPS; step += 1) {
    const angle = (step / CIRCLE_STEPS) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(angle), lat + dLat * Math.sin(angle)]);
  }
  return ring;
}

/** Zones as one collection, whichever shape each of them is stored in. */
export function geofencesToGeoJson(geofences: (Geofence | GeofenceDetail)[]) {
  const features = geofences
    .filter((zone) => zone.isActive)
    .map((zone) => {
      const ring =
        zone.geometry?.coordinates?.[0] ??
        (zone.centerLat !== null && zone.centerLon !== null && zone.radius
          ? circleToRing(zone.centerLat, zone.centerLon, zone.radius)
          : null);

      if (!ring) return null;

      return {
        type: 'Feature' as const,
        id: zone.id,
        properties: { id: zone.id, name: zone.name, color: zone.color },
        geometry: { type: 'Polygon' as const, coordinates: [ring] },
      };
    })
    .filter((feature): feature is NonNullable<typeof feature> => feature !== null);

  return { type: 'FeatureCollection' as const, features };
}
