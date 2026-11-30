import { z } from 'zod';
import { config } from '../../../config/env.js';

/**
 * Traccar reports `position.speed` in knots and distances in metres. Routly
 * stores km/h and kilometres, so the provider converts on ingest — which is why
 * a Traccar gateway needs no computed attributes to feed Routly.
 */
export const KNOTS_TO_KMH = 1.852;
export const METRES_TO_KM = 1 / 1000;

const traccarConfigSchema = z.object({
  /**
   * Which Traccar timestamp to treat as the message time.
   *
   * `fixTime` is when the GPS fix was taken and is the right default. Devices
   * that buffer offline and replay later report an accurate fixTime, so trips
   * land on the clock they actually happened on. Switch to `deviceTime` only
   * when a device's fix clock is known to be wrong.
   */
  timeSource: z.enum(['fixTime', 'deviceTime']).default('fixTime'),

  /**
   * Odometer source. `totalDistance` is Traccar's own accumulated distance and
   * is populated for every device; `odometer` is the hardware value and is only
   * present when the tracker reports one.
   */
  mileageSource: z.enum(['totalDistance', 'odometer']).default('totalDistance'),

  /**
   * Set to `kmh` if the gateway already converts speed — for example when a
   * Traccar computed attribute overwrites `speed` rather than adding a new one.
   * Leave at `knots` for a stock Traccar.
   */
  speedUnit: z.enum(['knots', 'kmh']).default('knots'),
});

export type TraccarConfig = z.infer<typeof traccarConfigSchema>;

export const DEFAULT_TRACCAR_CONFIG: TraccarConfig = traccarConfigSchema.parse({});

/**
 * An unset variable and one set to the empty string mean the same thing here.
 * Compose files commonly pass `${VAR:-}`, which yields "" rather than dropping
 * the variable — and "" would fail the enum instead of taking the default.
 */
function envOrUndefined(value: string | undefined): string | undefined {
  return value && value.trim() !== '' ? value.trim() : undefined;
}

/**
 * Load provider configuration from the environment. Each field falls back to
 * its default independently, so one invalid variable cannot silently reset the
 * others, and a missing variable can never fail ingest.
 */
export function loadTraccarConfig(): TraccarConfig {
  const candidate = {
    timeSource: envOrUndefined(config.TRACCAR_TIME_SOURCE),
    mileageSource: envOrUndefined(config.TRACCAR_MILEAGE_SOURCE),
    speedUnit: envOrUndefined(config.TRACCAR_SPEED_UNIT),
  };

  return {
    timeSource:
      traccarConfigSchema.shape.timeSource.safeParse(candidate.timeSource).data ??
      DEFAULT_TRACCAR_CONFIG.timeSource,
    mileageSource:
      traccarConfigSchema.shape.mileageSource.safeParse(candidate.mileageSource).data ??
      DEFAULT_TRACCAR_CONFIG.mileageSource,
    speedUnit:
      traccarConfigSchema.shape.speedUnit.safeParse(candidate.speedUnit).data ??
      DEFAULT_TRACCAR_CONFIG.speedUnit,
  };
}
