import type { EcoBreakdown, SeverityLevel } from 'fleet-telematics-analytics';

export type {
  EcoBreakdown,
  EcoComponentScore,
  EcoScore,
  SeverityLevel,
  TripEcoMetrics,
} from 'fleet-telematics-analytics';
export { ECO_SEVERITY_THRESHOLDS, ECO_WEIGHTS } from 'fleet-telematics-analytics';

/** Aggregated eco summary shared shape (driver / vehicle / fleet rollups). */
interface EcoSummaryBase {
  /** Number of scored trips in the range. */
  tripCount: number;
  /** Trip-count-weighted average EcoScore (0–100), or null when no trips. */
  avgEcoScore: number | null;
  level: SeverityLevel | null;
  /** Averaged component sub-scores across the rolled-up trips. */
  components: {
    fuel: number | null;
    idling: number | null;
    harsh: number | null;
    speeding: number | null;
    rpm: number | null;
  };
  /** Summed raw metrics across the rolled-up trips. */
  totals: {
    distanceKm: number;
    durationSec: number;
    idleSec: number;
    harshAccelCount: number;
    harshBrakeCount: number;
    harshCornerCount: number;
    fuelConsumedLiters: number | null;
    /**
     * Distance covered by the trips that reported those litres. `distanceKm`
     * counts every trip; only a subset carries a fuel sensor, so consumption
     * has to be `fuelConsumedLiters / fuelDistanceKm`, never over the total.
     */
    fuelDistanceKm: number | null;
  };
}

export interface DriverEcoSummary extends EcoSummaryBase {
  driverId: string | null;
  driverName: string | null;
}

export interface VehicleEcoSummary extends EcoSummaryBase {
  vehicleId: string;
  vehicleName: string | null;
  plateNumber: string | null;
}

export interface FleetEcoSummary extends EcoSummaryBase {
  /** Best / worst vehicles by avg eco score (for quick fleet insight). */
  bestVehicleId: string | null;
  worstVehicleId: string | null;
}

/** One scored trip row returned by the /trips endpoint. */
export interface TripEcoRow {
  tripId: string;
  vehicleId: string;
  vehicleName: string | null;
  driverId: string | null;
  startTime: string;
  endTime: string;
  ecoScore: number;
  level: SeverityLevel;
  breakdown: EcoBreakdown;
}
