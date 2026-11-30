import type { GeofenceTriggerConfig } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { evaluateGeofence, initialGeofenceState } from '../geofence.js';
import { BASE, CENTER_LAT, CENTER_LON, circle, FAR_LAT } from './geofence.fixtures.js';
import { atSeconds, makeMessage } from './helpers.js';

describe('evaluateGeofence', () => {
  it('fires on entry when mode is "inside"', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'gf-1', mode: 'inside' };
    const state = initialGeofenceState();

    // Start outside
    let r = evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: FAR_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(false);

    // Move inside -> fires
    r = evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 10), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(true);
    expect(r.data?.geofenceId).toBe('gf-1');
    expect(r.data?.mode).toBe('inside');
  });

  it('does not fire on entry when mode is "outside"', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'gf-1', mode: 'outside' };
    const state = initialGeofenceState();

    // Start inside -> mode is outside, so no fire
    let r = evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(false);

    // Move outside -> fires (exit transition)
    r = evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 10), lat: FAR_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(true);
    expect(r.data?.mode).toBe('outside');
  });

  it('fires at most once per side period', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'gf-1', mode: 'inside' };
    const state = initialGeofenceState();

    evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: FAR_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    const first = evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 10), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(first.triggered).toBe(true);

    // Still inside -> no re-fire
    const second = evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 20), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(second.triggered).toBe(false);
  });

  it('enforces minDwell before firing', () => {
    const config: GeofenceTriggerConfig = { geofenceId: 'gf-1', mode: 'inside', minDwell: 120 };
    const state = initialGeofenceState();

    // Enter at t=0 — dwell not satisfied
    let r = evaluateGeofence(
      makeMessage({ timestamp: new Date(BASE), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(false);

    // t=60s — still under minDwell
    r = evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 60), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(false);

    // t=130s — dwell satisfied -> fires
    r = evaluateGeofence(
      makeMessage({ timestamp: atSeconds(BASE, 130), lat: CENTER_LAT, lon: CENTER_LON }),
      config,
      state,
      [circle]
    );
    expect(r.triggered).toBe(true);
    expect(r.data?.dwellSeconds).toBe(130);
    expect(r.data?.minDwell).toBe(120);
  });
});
