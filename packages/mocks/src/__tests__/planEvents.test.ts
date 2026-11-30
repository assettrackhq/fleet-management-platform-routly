import './frozenNow';
import { describe, expect, it } from 'vitest';
import { activities } from '../activity';
import { vehicles } from '../data';
import { fleetLive } from '../live';
import { getVehicleEvents } from '../planEvents';

const vehicleEvents = getVehicleEvents();

import { planTrack } from '../planRoute';

/**
 * The vehicle page shows the day strip, the event journal, «last event» and
 * the mini-map side by side, so all four have to tell the same day.
 */
describe('events and track from the planned week', () => {
  const closedTrips = activities.filter((row) => row.type === 'trip' && row.end !== null);

  it('opens and closes every planned trip with its own events', () => {
    for (const trip of closedTrips.slice(0, 40)) {
      const own = vehicleEvents.filter((event) => event.vehicleId === trip.vehicleId);
      expect(own.find((e) => e.type === 'TRIP_START' && e.timestamp === trip.begin)).toBeDefined();
      expect(own.find((e) => e.type === 'TRIP_END' && e.timestamp === trip.end)).toBeDefined();
    }
  });

  it('reads the latest plan edge as each vehicle’s last event', () => {
    for (const row of fleetLive().vehicles) {
      const own = activities.filter((activity) => activity.vehicleId === row.id);
      // A stay that runs past midnight is cut into one segment per day; the
      // second one starts at the cut, which is no event, so it is no edge.
      const continues = (activity: (typeof own)[number]) =>
        own.some((prev) => prev.type === activity.type && prev.end === activity.begin);
      const latest = own
        .filter((activity) => !continues(activity))
        .reduce((max, activity) => (activity.begin > max ? activity.begin : max), '');
      expect(row.lastEvent?.timestamp ?? '').toBeTruthy();
      expect((row.lastEvent?.timestamp ?? '') >= latest).toBe(true);
    }
  });

  it('only speeds over the limit it reports', () => {
    for (const event of vehicleEvents.filter((e) => e.type === 'SPEEDING_END')) {
      const { maxSpeed, threshold } = event.data as { maxSpeed: number; threshold: number };
      if (event.id.startsWith('evt_act_')) expect(maxSpeed).toBeGreaterThan(threshold);
    }
  });

  // A trailer is towed at the truck's speed, so it can speed; it cannot idle.
  it('never idles a towed asset in the plan', () => {
    const towed = new Set(vehicles.filter((v) => v.assetClass === 'UNPOWERED').map((v) => v.id));
    const engine = vehicleEvents.filter(
      (e) => towed.has(e.vehicleId) && e.id.startsWith('evt_act_') && /^IDLE_/.test(e.type)
    );
    expect(engine).toHaveLength(0);
  });

  it('moves the track during a trip and nowhere else', () => {
    const trip = closedTrips[0];
    const track = planTrack(trip.vehicleId, { from: trip.begin, to: trip.end ?? undefined });
    expect(track).not.toBeNull();
    const points = track?.points ?? [];
    expect(points.length).toBeGreaterThan(2);
    expect(points.some((point) => point.speed > 0)).toBe(true);
    for (const point of points) {
      expect(point.timestamp >= trip.begin && point.timestamp <= (trip.end ?? '')).toBe(true);
    }
  });

  it('ends the track where the vehicle is now', () => {
    const vehicle = vehicles.find((v) => v.lastPosition);
    const now = new Date().toISOString();
    const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
    const track = vehicle ? planTrack(vehicle.id, { from: dayAgo, to: now }) : null;
    const last = track?.points.at(-1);
    expect(last?.lat).toBeCloseTo(vehicle?.lastPosition?.lat ?? 0, 4);
    expect(last?.lon).toBeCloseTo(vehicle?.lastPosition?.lon ?? 0, 4);
  });
});
