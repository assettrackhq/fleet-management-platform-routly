import { describe, expect, it } from 'vitest';
import { DEFAULT_SENSOR_CONFIG } from '../../constants/trackerPresets.js';
import { normalizeFlespiMessage } from '../../services/telemetry-providers/flespi/normalizer.js';

/**
 * Regression: a vehicle with no sensor mapping was handed `{}`, and the
 * normalizer returns null for every field whose config is absent. Production
 * stored 350k+ points with coordinates and nothing else — no speed, no
 * ignition, so no trips, idle, speeding or fuel events were ever produced.
 */
describe('sensor config fallback', () => {
  const raw = {
    ident: '356938030000070',
    timestamp: 1786540000,
    'position.latitude': -6.79,
    'position.longitude': 39.2,
    'position.speed': 47,
    'engine.ignition.status': true,
  };

  it('drops speed and ignition when the config is empty', () => {
    const m = normalizeFlespiMessage(raw, {});
    expect(m?.speed ?? null).toBeNull();
    expect(m?.ignition ?? null).toBeNull();
  });

  it('reads them with the standard Flespi mapping', () => {
    const m = normalizeFlespiMessage(raw, DEFAULT_SENSOR_CONFIG);
    expect(m?.speed).toBe(47);
    expect(m?.ignition).toBe(true);
  });

  /**
   * A firmware change makes these devices stop sending
   * `engine.ignition.status` and send the `din` bitmask instead. Without the
   * fallback ignition reads null on every message from then on, so no IDLE_END
   * event is ever emitted again and idle time shows zero across the whole fleet.
   */
  describe('when the firmware moves ignition into the din bitmask', () => {
    const noIgnition = { ...raw };
    delete (noIgnition as Record<string, unknown>)['engine.ignition.status'];

    it('reads bit 0 of din once the named field is gone', () => {
      expect(
        normalizeFlespiMessage({ ...noIgnition, din: 41681 }, DEFAULT_SENSOR_CONFIG)?.ignition
      ).toBe(true);
      // 32980 has four bits set and none of them is bit 0. Read as a flag it is
      // "greater than zero", and every parked vehicle looks like it is idling.
      expect(
        normalizeFlespiMessage({ ...noIgnition, din: 32980 }, DEFAULT_SENSOR_CONFIG)?.ignition
      ).toBe(false);
    });

    it('still prefers the named field when the device sends both', () => {
      const m = normalizeFlespiMessage(
        { ...raw, 'engine.ignition.status': false, din: 41681 },
        DEFAULT_SENSOR_CONFIG
      );
      expect(m?.ignition).toBe(false);
    });

    it('reports null when neither source is present', () => {
      expect(
        normalizeFlespiMessage(noIgnition, DEFAULT_SENSOR_CONFIG)?.ignition ?? null
      ).toBeNull();
    });
  });

  /**
   * The same failure in the other sensor. When `fuel.volume` stops arriving,
   * fuel reads null on every message. Nothing errors: a null level is what a
   * vehicle with no fuel sensor looks like, so a fleet-wide loss is invisible
   * until somebody counts rows.
   */
  describe('when the firmware moves fuel onto the LLS probes', () => {
    const withLls = {
      ...raw,
      'custom.lls_lvl_add1': 21_240,
    };

    it('refuses to report raw probe counts as litres', () => {
      // The chain finds the probe, and 21,240 raw counts are not 21,240
      // litres — the range check rejects them. This is the honest outcome:
      // turning counts into litres needs the tank's calibration table, which
      // only the operator has, and inventing one would put a plausible number
      // on a screen somebody bills against.
      expect(normalizeFlespiMessage(withLls, DEFAULT_SENSOR_CONFIG)?.fuelLevel ?? null).toBeNull();
    });

    it('reads the probe through a calibration table even when the type still says litres', () => {
      // The trap this closes. The preset ships `type: 'liters'`, which is right
      // for `fuel.volume` and wrong for a probe, and the form does not connect
      // the two — so a fleet enters a correct table, nothing changes, and fuel
      // stays as null as it was before they did the work.
      const mismatched = {
        ...DEFAULT_SENSOR_CONFIG,
        fuel: {
          ...DEFAULT_SENSOR_CONFIG.fuel!,
          type: 'liters' as const,
          calibration: [
            { raw: 1_308, liters: 0 },
            { raw: 30_000, liters: 400 },
          ],
        },
      };

      const level = normalizeFlespiMessage(withLls, mismatched)?.fuelLevel;
      expect(level).toBeGreaterThan(270);
      expect(level).toBeLessThan(290);
    });

    it('reads the probe once that calibration exists', () => {
      const calibrated = {
        ...DEFAULT_SENSOR_CONFIG,
        fuel: {
          ...DEFAULT_SENSOR_CONFIG.fuel!,
          type: 'raw' as const,
          calibration: [
            { raw: 1_308, liters: 0 },
            { raw: 30_000, liters: 400 },
          ],
        },
      };

      const level = normalizeFlespiMessage(withLls, calibrated)?.fuelLevel;
      expect(level).toBeGreaterThan(270);
      expect(level).toBeLessThan(290);
    });

    it('prefers the named field while it is still there', () => {
      const both = { ...withLls, 'fuel.volume': 120 };
      expect(normalizeFlespiMessage(both, DEFAULT_SENSOR_CONFIG)?.fuelLevel).toBe(120);
    });

    it('reads a saturated probe as no data rather than as a full tank', () => {
      // 32768 is what an LLS reports when disconnected. Calibration clamps to
      // its top point, so this would otherwise be a full tank at the exact
      // moment the sensor failed.
      const saturated = { ...raw, 'custom.lls_lvl_add1': 32_768 };
      expect(
        normalizeFlespiMessage(saturated, DEFAULT_SENSOR_CONFIG)?.fuelLevel ?? null
      ).toBeNull();
    });
  });

  it('leaves per-message distance out of the odometer column', () => {
    // `custom.odo` is metres since the last message. Treating it as an odometer
    // puts 40,029 km and 0.12 km in the same column — one an
    // absolute reading, the other a step — and anything summing the column
    // then reports a vehicle that has travelled 120 metres in its life.
    const moving = { ...raw, 'custom.odo': 750 };
    expect(normalizeFlespiMessage(moving, DEFAULT_SENSOR_CONFIG)?.mileage ?? null).toBeNull();
  });

  it('refuses a message it cannot place in time or space', () => {
    expect(normalizeFlespiMessage({}, DEFAULT_SENSOR_CONFIG)).toBeNull();
  });
});
