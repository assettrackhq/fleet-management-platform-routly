import type { Geofence, GeofenceDetail, TrackPoint, Vehicle } from '@/types';
import type {
  geofencesToGeoJson,
  headingToGeoJson,
  trackToGeoJson,
  vehiclesToGeoJson,
} from './shapes';

export interface MapRegion {
  latitude: number;
  longitude: number;
  zoom: number;
}

export interface FleetMapProps {
  vehicles: Vehicle[];
  selectedVehicleId?: string;
  onVehiclePress?: (vehicle: Vehicle) => void;
  initialRegion?: MapRegion;
  /** Draws a route line — the day's track on the vehicle screen, say. */
  track?: Pick<TrackPoint, 'lat' | 'lon'>[];
  /** Zones to draw underneath the vehicles. Omitted means the layer is off. */
  geofences?: (Geofence | GeofenceDetail)[];
  onGeofencePress?: (geofence: Geofence | GeofenceDetail) => void;
  /**
   * How much of the map is covered from the bottom — the sheet on the fleet
   * screen. Framing uses it as padding so the fleet lands in the strip the
   * reader can see rather than behind the sheet.
   */
  bottomInset?: number;
  /** Draws the platform's own location puck. Off until permission is given. */
  showsUserLocation?: boolean;
  /** Fly here when it changes — the locate control's answer. */
  focusOn?: { latitude: number; longitude: number } | null;
  /**
   * A picture of where something is, rather than a map to move around.
   *
   * A map at the top of a scrolling screen takes every drag that starts on it,
   * so the page underneath cannot be scrolled at all — which is what the
   * vehicle, trip and zone screens each did. Their map is a header, not the
   * subject, so it gives the gesture back.
   */
  isStatic?: boolean;
}

export interface FleetLayersProps {
  vehicles: ReturnType<typeof vehiclesToGeoJson>;
  heading: ReturnType<typeof headingToGeoJson>;
  track: ReturnType<typeof trackToGeoJson>;
  zones: ReturnType<typeof geofencesToGeoJson> | null;
  isDark: boolean;
  allVehicles: Vehicle[];
  geofences?: (Geofence | GeofenceDetail)[];
  onVehiclePress?: (vehicle: Vehicle) => void;
  onGeofencePress?: (geofence: Geofence | GeofenceDetail) => void;
}
