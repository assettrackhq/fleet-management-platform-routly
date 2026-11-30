import type { Activity } from '@/lib/api';

/** What a stretch of the day strip says the vehicle was doing. */
export type SegmentKind = 'moving' | 'idle' | 'parking' | 'nodata';

export interface DaySegment {
  kind: SegmentKind;
  start: number;
  end: number;
}

/**
 * The calculators' slugs the strip draws, in the order they win an overlap:
 * a trip outranks the idling inside it, and idling outranks the short `stop`
 * a parking began with. `connectivity` is the engine's own "no data".
 */
const KIND_BY_TYPE: [type: string, kind: SegmentKind][] = [
  ['trip', 'moving'],
  ['idle', 'idle'],
  ['parking', 'parking'],
  ['stop', 'parking'],
  ['connectivity', 'nodata'],
];

/** The bounds of a local day, from a `YYYY-MM-DD`; DST makes some 23 or 25 hours long. */
export function dayBounds(day: string): { start: number; end: number } {
  const start = new Date(`${day}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start: start.getTime(), end: end.getTime() };
}

/** `range` minus every stretch already in `taken`. */
function uncovered(range: [number, number], taken: DaySegment[]): [number, number][] {
  let parts: [number, number][] = [range];
  for (const segment of taken) {
    parts = parts.flatMap(([from, to]): [number, number][] => {
      if (segment.end <= from || segment.start >= to) return [[from, to]];
      const pieces: [number, number][] = [];
      if (segment.start > from) pieces.push([from, segment.start]);
      if (segment.end < to) pieces.push([segment.end, to]);
      return pieces;
    });
  }
  return parts;
}

/**
 * One day of intervals as a gapless strip, from midnight to the end of the day
 * or to now, whichever comes first. Anything the intervals do not cover is "no
 * data" — a tracker that went quiet is not a vehicle that was parked. An open
 * interval runs to now.
 */
export function buildDaySegments(activities: Activity[], day: string, now: number): DaySegment[] {
  const bounds = dayBounds(day);
  const cut = Math.min(bounds.end, now);
  if (cut <= bounds.start) return [];

  const painted: DaySegment[] = [];
  for (const [type, kind] of KIND_BY_TYPE) {
    for (const activity of activities) {
      if (activity.type !== type) continue;
      const start = Math.max(Date.parse(activity.begin), bounds.start);
      const end = Math.min(activity.end ? Date.parse(activity.end) : now, cut);
      if (!(end > start)) continue;
      for (const [from, to] of uncovered([start, end], painted)) {
        painted.push({ kind, start: from, end: to });
      }
    }
  }

  const gaps = uncovered([bounds.start, cut], painted).map(
    ([start, end]): DaySegment => ({ kind: 'nodata', start, end })
  );
  const ordered = [...painted, ...gaps].sort((a, b) => a.start - b.start);

  // Neighbours of one kind read as one stretch.
  return ordered.reduce<DaySegment[]>((merged, segment) => {
    const last = merged[merged.length - 1];
    if (last && last.kind === segment.kind && last.end === segment.start) last.end = segment.end;
    else merged.push({ ...segment });
    return merged;
  }, []);
}

/** The fill each kind wears, in the strip and beside a row of the list. */
export const SEGMENT_FILL: Record<SegmentKind, string> = {
  moving: 'bg-status-moving',
  idle: 'bg-status-idle',
  parking: 'bg-status-parked/35',
  nodata: 'bg-[repeating-linear-gradient(45deg,var(--border)_0_3px,transparent_3px_6px)]',
};
