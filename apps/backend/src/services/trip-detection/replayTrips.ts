import type { TelemetryRow } from 'fleet-telematics-store';
import type { Event } from '../../types/index.js';
import type { ScoringProfile } from '../analysis-config/defaults.js';
import type { TripProfile } from '../analysis-config/tripProfile.js';
import { EcoDrivingCalculator } from '../calculators/EcoDrivingCalculator.js';
import { rowsToMessages } from '../calculators/engine/replayMessages.js';
import { TripCalculator } from '../calculators/TripCalculator.js';

export interface TripReplayOptions {
  /** Null runs on the calculator's own defaults, as live does for an unconfigured unit. */
  profile: TripProfile | undefined;
  /**
   * Whether the unit has an ignition channel at all. The store keeps ignition
   * as 0 or 1, so a unit that never reported one reads back as "off"
   * throughout — which would close every trip it ever made. Live, such a
   * unit's ignition is unknown, and so it is here.
   */
  readsIgnition: boolean;
  /** Events before this are history the replay only read to know where it stood. */
  since: Date;
  /** How the fleet scores a trip, and the unit's speed limit, as live injects them. */
  scoring: ScoringProfile;
  speedLimit: number | null;
  /**
   * The harsh events stored for the period, oldest first. The eco score counts
   * them rather than detecting them again, as live does; the store does not
   * keep the accelerometer they were detected from.
   */
  harsh: Event[];
}

/**
 * One unit's trip detection run again over a stretch of its stored telemetry,
 * on the settings it has now (#115), with each trip's eco score computed over
 * the trip as now cut. State carries from one chunk to the next, so a trip
 * that straddles a chunk boundary is one trip.
 *
 * Only the TRIP_END of each trip comes out, and only from `since` on: it carries
 * the whole trip, start included, and its eco score. Earlier ones are history
 * the replay read to know where it stood.
 */
export class TripReplay {
  private readonly trips = new TripCalculator();
  private readonly eco = new EcoDrivingCalculator();
  private tripState: Record<string, unknown> = this.trips.getInitialState();
  private ecoState: Record<string, unknown> = this.eco.getInitialState() as never;
  private harshAt = 0;
  private lastMs = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly vehicleId: string,
    private readonly options: TripReplayOptions
  ) {}

  /** Stored harsh events since the previous message, up to this one. */
  private harshUntil(ms: number): Event[] {
    const out: Event[] = [];
    const { harsh } = this.options;
    while (this.harshAt < harsh.length && harsh[this.harshAt].timestamp.getTime() <= ms) {
      const event = harsh[this.harshAt++];
      if (event.timestamp.getTime() > this.lastMs) out.push(event);
    }
    return out;
  }

  detect(rows: TelemetryRow[]): Event[] {
    const { profile, readsIgnition, scoring, speedLimit } = this.options;
    const events: Event[] = [];
    for (const stored of rowsToMessages(rows)) {
      const message = readsIgnition ? stored : { ...stored, ignition: null };
      const tripInput = profile ? { ...this.tripState, configThresholds: profile } : this.tripState;
      const found = this.trips.process(message, this.vehicleId, tripInput);
      this.tripState = found.newState;

      const ms = message.timestamp.getTime();
      const ecoInput = {
        ...this.ecoState,
        configScoring: scoring,
        ...(typeof speedLimit === 'number' ? { configSpeedLimit: speedLimit } : {}),
      };
      // Decorates the TRIP_END it is handed with the trip's score, in place.
      const scored = this.eco.process(message, this.vehicleId, ecoInput, [
        ...found.events,
        ...this.harshUntil(ms),
      ]);
      this.ecoState = scored.newState;
      this.lastMs = ms;
      for (const event of found.events) this.keep(event, events);
    }
    return events;
  }

  private keep(event: Event, events: Event[]) {
    if (event.type === 'TRIP_END' && event.timestamp >= this.options.since) events.push(event);
  }
}
