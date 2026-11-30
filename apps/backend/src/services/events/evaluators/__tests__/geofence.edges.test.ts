import type { GeofenceTriggerConfig } from '@routly/shared';
import { describe, expect, it, vi } from 'vitest';
import { evaluateGeofence, initialGeofenceState } from '../geofence.js';
import { BASE, CENTER_LAT, CENTER_LON, circle, FAR_LAT } from './geofence.fixtures.js';
import { atSeconds, makeMessage } from './helpers.js';

describe('evaluateGeofence', () => {
  it('gracefully returns triggered:false and warns when geofence is missing', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'missing', mode: 'inside' };
    const state = initialGeofenceState();
    const logger = { warn: vi.fn() };

    const r = evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle],
      logger
    );
    expect(r.triggered).toBe(false);
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('returns triggered:false when message has no position', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'gf-1', mode: 'inside' };
    const state = initialGeofenceState();
    const r = evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: null, lon: null }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(false);
  });

  it('logs at most once (debug) when no geofence resolves', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'missing', mode: 'inside' };
    const state = initialGeofenceState();
    const logger = { warn: vi.fn(), debug: vi.fn() };

    // Two consecutive unresolved messages -> only one log, at debug level.
    evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle],
      logger
    );
    evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 10), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle],
      logger
    );
    expect(logger.debug).toHaveBeenCalledOnce();
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('fires again on a new entry after leaving', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'gf-1', mode: 'inside' };
    const state = initialGeofenceState();

    evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: FAR_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(
      evaluateGeofence(
        makeMessage({ timestamp: atSeconds(BASE, 10), lat: CENTER_LAT, lon: CENTER_LON }),
        config,
        state,
        [circle]
      ).triggered
    ).toBe(true);

    // Leave
    evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 20), lat: FAR_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );

    // Re-enter -> fires again
    expect(
      evaluateGeofence(
        makeMessage({ timestamp: atSeconds(BASE, 30), lat: CENTER_LAT, lon: CENTER_LON }),
        config,
        state,
        [circle]
      ).triggered
    ).toBe(true);
  });
});
