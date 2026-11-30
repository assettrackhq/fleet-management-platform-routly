export interface DrivingFetchFilter {
  /** Resolved vehicle ids. Empty means no access — the query short-circuits. */
  vehicleIds: string[];
  /** Driver ids; `UNASSIGNED_DRIVER` matches rows with no driver. */
  driverIds?: string[];
  from: Date;
  to: Date;
  /** Scoring criterion slugs (route applies the profile default). */
  criteria: string[];
  /** Tier indexes to keep; undefined keeps all. */
  tiers?: number[];
}

export interface FetchedViolation {
  id: string;
  vehicleId: string;
  driverId: string | null;
  type: string;
  /** Stored severity (tier severity for scored calculators). */
  severity: string;
  tier: number;
  weight: number;
  /** Scored value: km/h over the limit, G-force, … */
  value: number;
  distanceKm: number;
  durationSec: number;
  lat: number | null;
  lon: number | null;
  endLat: number | null;
  endLon: number | null;
  begin: Date;
  /** Null while the interval is still open. */
  end: Date | null;
  /** The logbook trip it happened in; null outside any recorded trip. */
  tripId: string | null;
}

export interface FetchedTrip {
  vehicleId: string;
  driverId: string | null;
  distanceKm: number;
  durationSec: number;
  begin: Date;
}

export interface DrivingNames {
  vehicleNames: Map<string, { name: string; plateNumber: string }>;
  driverNames: Map<string, string>;
  criterionNames: Map<string, string>;
}

export interface DrivingDataset extends DrivingNames {
  violations: FetchedViolation[];
  trips: FetchedTrip[];
}
