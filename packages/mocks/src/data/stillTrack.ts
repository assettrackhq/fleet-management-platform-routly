import { iso } from './primitives';

/**
 * A unit that did not move over the window: the same position, speed 0, a
 * point a minute (at most 120), as a tracker parked or idling reports it. Its
 * replay is one still marker, not a wander through streets it never drove.
 */
export function stillTrack(
  vehicleId: string,
  window: { from: number; to: number },
  position: { lat: number; lon: number },
  ignition: 0 | 1 = 0
) {
  const span = Math.max(window.to - window.from, 60_000);
  const count = Math.min(120, Math.max(2, Math.floor(span / 60_000) + 1));
  const step = span / (count - 1);
  const points = Array.from({ length: count }, (_, i) => ({
    timestamp: iso(new Date(window.from + i * step)),
    lat: Number(position.lat.toFixed(5)),
    lon: Number(position.lon.toFixed(5)),
    speed: 0,
    course: 0,
    ignition,
  }));
  return {
    vehicleId,
    from: points[0].timestamp,
    to: points[points.length - 1].timestamp,
    points,
    count: points.length,
    limited: false,
  };
}
