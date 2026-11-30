import type { GeofenceGeometry } from '../GeofenceEditor';
import type { GeofenceFormInput, GeofenceModalProps } from './types';

export function geofenceToFormValues(
  geofence: NonNullable<GeofenceModalProps['geofence']>
): GeofenceFormInput {
  return {
    name: geofence.name,
    description: geofence.description,
    type: geofence.type,
    color: geofence.color,
    category: geofence.category,
    speedLimit: geofence.speedLimit,
    alertOnEnter: geofence.alertOnEnter,
    alertOnExit: geofence.alertOnExit,
    alertMinDwell: geofence.alertMinDwell,
    alertMaxDwell: geofence.alertMaxDwell,
    applyToAll: geofence.applyToAll,
    groupId: geofence.groupId,
    centerLat: geofence.centerLat,
    centerLon: geofence.centerLon,
    radius: geofence.radius,
    // Stored geometry passed validation on write, so it satisfies the
    // form schema by construction; the API type just does not say so.
    geometry: (geofence.geometry ?? null) as GeofenceFormInput['geometry'],
  };
}

export function formToInitialGeometry(
  selectedType: GeofenceFormInput['type'],
  centerLat: GeofenceFormInput['centerLat'],
  centerLon: GeofenceFormInput['centerLon'],
  radius: GeofenceFormInput['radius'],
  geometry: GeofenceFormInput['geometry']
): Partial<GeofenceGeometry> | undefined {
  if (selectedType === 'CIRCLE' && centerLat != null && centerLon != null) {
    // `useWatch` reports what sits in the field, which for these three is
    // whatever the `<input>` holds; the schema coerces on submit, not here.
    return {
      type: 'CIRCLE',
      center: [Number(centerLon), Number(centerLat)],
      radius: Number(radius) || 500,
    };
  }
  if (selectedType === 'POLYGON' && geometry?.coordinates?.[0]) {
    // Stored GeoJSON ring (closed) → editor's flat open ring
    const ring = geometry.coordinates[0] as [number, number][];
    const open =
      ring.length > 1 &&
      ring[0][0] === ring[ring.length - 1][0] &&
      ring[0][1] === ring[ring.length - 1][1]
        ? ring.slice(0, -1)
        : ring;
    return { type: 'POLYGON', coordinates: open };
  }
  return undefined;
}
