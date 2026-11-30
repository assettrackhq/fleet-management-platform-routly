import { makeTrack, stillTrack } from '../data';

interface Window {
  from?: string;
  to?: string;
}

const msWindow = ({ from, to }: Window) => {
  const end = to ? Math.min(Date.parse(to), Date.now()) : Date.now();
  return { from: from ? Date.parse(from) : end - 120 * 60_000, to: end };
};

/**
 * The track for a window the plan does not reach. The demo has no trips
 * before its plan, so the vehicle was parked and stands still where it is —
 * an old fuel fill replays as one still marker, not a drive nobody made.
 */
export function trackBeforePlan(
  vehicleId: string,
  window: Window,
  position: { lat: number; lon: number } | null
) {
  return position
    ? stillTrack(vehicleId, msWindow(window), position)
    : makeTrack(vehicleId, window);
}
