import type { TrackPoint } from '@/lib/api';

const MINUTE_MS = 60_000;

/** Around a moment (a fuel fill, a harsh brake): enough road either side to read it. */
const POINT_PAD_MINUTES = 10;
/** Around an interval (an idle, a speeding stretch): how the unit got there and left. */
const SPAN_PAD_MINUTES = 3;

/**
 * The window a record replays over. A point record has no duration, so it
 * gets ±`POINT_PAD_MINUTES` around it; an interval gets a little either side.
 * The end never runs past now (rounded up to the minute) — there is no track
 * in the future, and the server refuses a window that ends before it begins.
 */
export function replayWindow(
  from: string,
  to?: string | null,
  now: Date = new Date()
): { from: string; to: string } {
  const start = new Date(from).getTime();
  const end = to ? new Date(to).getTime() : start;
  const pad = (end > start ? SPAN_PAD_MINUTES : POINT_PAD_MINUTES) * MINUTE_MS;
  // Whole minutes: the window is a query key, and one that moved every render
  // would refetch the track every render.
  const nowMs = Math.ceil(now.getTime() / MINUTE_MS) * MINUTE_MS;
  const paddedEnd = Math.min(end + pad, Math.max(nowMs, start + MINUTE_MS));
  return {
    from: new Date(start - pad).toISOString(),
    to: new Date(paddedEnd).toISOString(),
  };
}

/** The first point at or after `at`, or the last point when `at` is past the track. */
export function indexAt(track: TrackPoint[], at?: string | null): number {
  if (!at || track.length === 0) return 0;
  const target = new Date(at).getTime();
  if (Number.isNaN(target)) return 0;
  const index = track.findIndex((point) => new Date(point.timestamp).getTime() >= target);
  return index === -1 ? track.length - 1 : index;
}
