import type { AssetClass, CurrentDriver } from '@routly/shared';

export interface VehicleRow {
  id: string;
  name: string;
  plateNumber?: string;
  status: 'moving' | 'stopped' | 'idle' | 'offline';
  /**
   * Whether the thing has an engine of its own. It decides which statuses it
   * can be in and what they are called — a trailer is at rest, not parked,
   * and never idling.
   */
  assetClass?: AssetClass;
  speed: number | null;
  location: string;
  fuel: number | null; // Fuel level in liters
  fuelTankVolume?: number | null; // Tank capacity in liters
  lat: number | null;
  lng: number | null;
  heading?: number | null;
  // Daily aggregations
  trips?: number;
  distance?: number;
  maxSpeed?: number;
  speedingCount?: number;
  harshCount?: number;
  idleMinutes?: number;
  fuelUsed?: number;
  // Vehicle info
  driver?: string;
  driverId?: string;
  /**
   * Who is behind the wheel right now: the open assignment first, the static
   * default next. `driver` above stays the static name for anything keyed on
   * it; screens read this for the live answer.
   */
  currentDriver?: CurrentDriver | null;
  /** Brand and model, e.g. "Volvo FH16". */
  makeAndModel?: string;
  trackerImei?: string;
  /** When the position was reported. A map dot without this cannot show its age. */
  lastSeen?: string;
}

export interface VehicleEventRow {
  id: string;
  type:
    | 'TRIP_START'
    | 'TRIP_END'
    | 'SPEEDING_START'
    | 'SPEEDING_END'
    | 'FUEL_FILL'
    | 'FUEL_DRAIN'
    | 'IDLE_START'
    | 'IDLE_END'
    | 'GEOFENCE_ENTER'
    | 'GEOFENCE_EXIT'
    | 'GEOFENCE_DWELL_MIN'
    | 'GEOFENCE_DWELL_MAX'
    | 'GEOFENCE_SPEEDING'
    | 'HARSH_ACCELERATION'
    | 'HARSH_BRAKING'
    | 'HARSH_CORNERING'
    // Produced by the configurable trigger engine rather than a calculator.
    // They were missing here, so 71% of real events had a type the UI could not
    // name and rendered as a blank row.
    | 'STOP'
    | 'PARKING'
    | 'ENGINE_HOURS'
    | 'LOW_FUEL'
    | 'DRIVER_CHANGED'
    // Retired: the configurable engine does not emit these, but rows written
    // before that are the only record of trips from early August.
    | 'TRIP'
    | 'IDLE'
    | 'SPEEDING';
  timestamp: string;
  data?: {
    duration?: number; // seconds
    // Emitted by the duration and threshold evaluators.
    durationSeconds?: number;
    minDuration?: number;
    value?: number;
    threshold?: number;
    parameter?: string;
    distance?: number; // km
    maxSpeed?: number;
    avgSpeed?: number;
    speed?: number;
    limit?: number;
    volume?: number;
    reason?: string;
    geofenceId?: string;
    geofenceName?: string;
    dwellMinutes?: number;
    minDwell?: number;
    maxDwell?: number;
    currentSpeed?: number;
    zoneSpeedLimit?: number;
  };
}
