import type { GeofenceTriggerConfig } from '@routly/shared';
import type { GeofenceData, GeoJSONPolygon } from 'fleet-telematics-analytics';
import { isPointInCircle, isPointInPolygon } from 'fleet-telematics-analytics';
import type { NormalizedMessage } from '../../../types/index.js';
import type { GeofenceState, TriggerEvaluationResult } from '../types.js';

/**
 * Returns the initial geofence state.
 * `inside === null` is encoded as `false` with `since === null` to mean "unknown/uninitialized".
 */
export function initialGeofenceState(): GeofenceState {
  return { inside: false, since: null };
}

/** The config's geofence among the vehicle's, or null when it is not one of them. */
function resolveGeofence(
  config: GeofenceTriggerConfig,
  geofences: GeofenceData[] | undefined
): GeofenceData | null {
  if (!config.geofenceId || !geofences) return null;
  return geofences.find((g) => g.id === config.geofenceId) ?? null;
}

function isPointInsideGeofence(lat: number, lon: number, geofence: GeofenceData): boolean {
  if (geofence.type === 'CIRCLE') {
    if (geofence.centerLat == null || geofence.centerLon == null || geofence.radius == null) {
      return false;
    }
    return isPointInCircle(lat, lon, geofence.centerLat, geofence.centerLon, geofence.radius);
  }

  if (geofence.type === 'POLYGON' && geofence.geometry) {
    const geo = geofence.geometry as GeoJSONPolygon;
    if (geo.type === 'Polygon' && geo.coordinates?.[0]) {
      return isPointInPolygon(lat, lon, geo.coordinates[0]);
    }
  }

  return false;
}

/**
 * Evaluate a geofence inside/outside transition.
 *
 * Stateful: mutates `state` in place. The caller prefetches geofences (cached via
 * fastify.geofenceConfig) and the per-(vehicle,eventType) state, and persists once.
 *
 * Fires on the mode-matched transition (mode 'inside' -> on entry, 'outside' -> on exit),
 * enforcing `minDwell` seconds on the matched side before firing once per side period.
 *
 * If the geofence does not resolve, logs ONCE at debug level (not a
 * per-message error) and returns {triggered:false}.
 */
export function evaluateGeofence(
  message: NormalizedMessage,
  config: GeofenceTriggerConfig,
  state: GeofenceState,
  geofences: GeofenceData[] | undefined,
  logger?: {
    warn?: (obj: unknown, msg?: string) => void;
    debug?: (obj: unknown, msg?: string) => void;
  }
): TriggerEvaluationResult {
  if (message.lat == null || message.lon == null) {
    return { triggered: false };
  }

  const geofence = resolveGeofence(config, geofences);
  if (!geofence) {
    // Hot path: only log once per side period (guard via state) and at debug
    // level — an unresolved geofence is config drift, not a per-message error.
    if (!state.warnedMissing) {
      state.warnedMissing = true;
      const payload = { geofenceId: config.geofenceId };
      const message = 'GeofenceEvaluator: geofence not found for vehicle, skipping';
      // Called through the logger, not lifted off it: `(a ?? b)?.()` detaches
      // the method from its object, and pino's own `this` is what carries the
      // message prefix — so this threw, and the throw took the whole batch's
      // dynamic event evaluation down with it.
      if (logger?.debug) logger.debug(payload, message);
      else logger?.warn?.(payload, message);
    }
    return { triggered: false };
  }

  const inside = isPointInsideGeofence(message.lat, message.lon, geofence);
  const now = message.timestamp.getTime();
  const minDwell = config.minDwell ?? 0;

  // First-ever observation for this (vehicle, eventType): seed the side without
  // firing — there's no known previous side, so we can't claim a real transition.
  // `since === null` AND no prior fire marker identifies the uninitialized state.
  const isFirstObservation = state.since === null && state.firedFor === undefined;
  if (isFirstObservation) {
    state.inside = inside;
    state.since = message.timestamp.toISOString();
    state.firedFor = null; // mark as initialized (distinct from undefined)
    return { triggered: false };
  }

  // Detect a genuine side change and start a new period.
  if (state.inside !== inside || state.since === null) {
    state.inside = inside;
    state.since = message.timestamp.toISOString();
  }

  // We only fire when the current side matches the configured mode.
  const sideMatchesMode =
    (config.mode === 'inside' && inside) || (config.mode === 'outside' && !inside);
  if (!sideMatchesMode) {
    return { triggered: false };
  }

  const sinceMs = new Date(state.since!).getTime();
  const dwellSeconds = Math.max(0, (now - sinceMs) / 1000);
  if (dwellSeconds < minDwell) {
    return { triggered: false };
  }

  // Fire at most once per side period. `firedFor` records the `since` of the period
  // that already fired; matching it means we've already emitted an event this period.
  if (state.firedFor === state.since) {
    return { triggered: false };
  }
  state.firedFor = state.since;

  return {
    triggered: true,
    data: {
      geofenceId: geofence.id,
      geofenceName: geofence.name,
      category: geofence.category,
      mode: config.mode,
      ...(minDwell > 0 ? { dwellSeconds, minDwell } : {}),
    },
  };
}
