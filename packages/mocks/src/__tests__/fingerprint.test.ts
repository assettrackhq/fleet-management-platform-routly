import { describe, expect, it } from 'vitest';
import { drivers, events, vehicles } from '../data';

/**
 * The demo fleet is generated from a fixed seed, so every draw depends on the
 * one before it: moving a single `faker` call — or, since `data/` became a
 * directory, re-ordering the files in its barrel — silently hands every vehicle
 * a different plate. Nothing else here would fail, because the data stays
 * internally coherent; it is simply a different fleet. These fingerprints fail
 * instead, and they are safe to update deliberately when the fixtures change.
 */
function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
}

describe('demo dataset', () => {
  it('draws the same fleet it always has', () => {
    // Four trailers were appended to the fleet, so the vehicle rows changed and
    // every draw after them moved with it — events are drawn later. Trips are
    // not drawn at all: they come from the day plan, which `faker` never sees.
    // Drivers come first and are unchanged, which is the check that nothing
    // before the trailers moved.
    // Names are drawn without replacement now, so the second Ewa Kwiatkowska
    // was renamed; a taken name steps to the next one without drawing again,
    // so that one name is the only value that changed — vehicles and events
    // keep their fingerprints.
    // Ids became UUIDs with the Postgres baseline (#487), so all three moved; the
    // plates, names and event types behind them were not touched.
    expect(fingerprint(vehicles.map((v) => [v.id, v.plateNumber, v.model, v.color]))).toBe(
      '93a327d2'
    );
    expect(fingerprint(drivers.map((d) => [d.id, d.name]))).toBe('4a318a91');
    expect(fingerprint(events.map((e) => [e.id, e.type]))).toBe('39dca404');
  });

  // Two drivers once shared "Ewa Kwiatkowska": a driver filter or a ranking
  // row then named two people nobody could tell apart.
  it('names every driver differently', () => {
    const names = drivers.map((d) => d.name);
    expect(new Set(names).size).toBe(names.length);
  });

  /**
   * The per-class statuses are only visible in a fleet that has both classes,
   * and only honest if the unpowered half reports no ignition: a trailer
   * fixture with `ignition: true` would be derived as idling by the very rule
   * this data exists to demonstrate.
   */
  it('carries assets of both classes, and never fakes an ignition line', () => {
    const towed = vehicles.filter((v) => v.assetClass === 'UNPOWERED');
    expect(towed).toHaveLength(4);
    expect(vehicles.filter((v) => v.assetClass !== 'UNPOWERED')).toHaveLength(24);

    const towedIds = new Set(towed.map((v) => v.id));
    const engineEvents = events.filter(
      (event) =>
        towedIds.has(event.vehicleId) && /^(IDLE_|FUEL_|LOW_FUEL|DRIVER_CHANGED)/.test(event.type)
    );
    expect(engineEvents).toHaveLength(0);

    for (const vehicle of towed) {
      expect(vehicle.lastPosition?.ignition).toBe(false);
      expect(vehicle.fuelTankVolume).toBeNull();
      expect(vehicle.todayStats?.idleMinutes).toBe(0);
      expect(vehicle.driverId).toBeNull();
    }
  });
});
