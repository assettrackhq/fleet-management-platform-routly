import type { EventType } from '@routly/shared';
import type { EcoBreakdown } from './ecodriving.js';

export interface Event {
  id?: string;
  vehicleId: string;
  type: EventType;
  timestamp: Date;
  endTimestamp?: Date;
  lat?: number;
  lon?: number;
  data: Record<string, unknown>;
  /**
   * Eco-driving score (0–100) for TRIP_END events. Populated at ingest time by
   * the EcoDrivingCalculator and persisted onto Event.ecoScore. Undefined for
   * all other event types.
   */
  ecoScore?: number;
  /** Detailed eco-score breakdown, persisted onto Event.ecoBreakdown. */
  ecoBreakdown?: EcoBreakdown;
}
