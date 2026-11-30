import { useMemo } from 'react';
import { useActivities, useActivitiesSummary } from '@/hooks';
import { useNow } from '@/hooks/useNow';
import type { ActivitiesSummary, Activity } from '@/lib/api';

export interface TypeTotals {
  count: number;
  seconds: number;
}

/**
 * Count and seconds per interval type inside `[from, to)`.
 *
 * The API's summary counts every interval that touches the window, whole, and
 * leaves the open ones out. The strip clips at midnight and runs an open
 * interval to now, and the figures above it must agree with it — so the
 * intervals crossing an edge are corrected here: their whole length comes out,
 * the part inside the window goes in.
 */
export function periodTotals(
  summary: ActivitiesSummary['data'],
  edges: Activity[],
  window: { from: number; to: number; now: number }
): Map<string, TypeTotals> {
  const totals = new Map(
    summary.map((row) => [row.type, { count: row.count, seconds: row.totalSeconds }])
  );
  const seen = new Set<string>();
  for (const activity of edges) {
    if (seen.has(activity.id)) continue;
    seen.add(activity.id);
    const begin = Date.parse(activity.begin);
    const end = activity.end ? Date.parse(activity.end) : window.now;
    const inside = Math.min(end, window.to, window.now) - Math.max(begin, window.from);
    const counted = activity.end ? (end - begin) / 1000 : 0;
    const row = totals.get(activity.type) ?? { count: 1, seconds: 0 };
    row.seconds += Math.max(0, inside) / 1000 - counted;
    totals.set(activity.type, row);
  }
  return totals;
}

/** `periodTotals` for one vehicle over the page's period, from four small requests. */
export function usePeriodTotals(vehicleId: string, range: { from: string; to: string }) {
  const now = useNow();
  const to = Date.parse(range.to);
  const summary = useActivitiesSummary({ vehicleId, ...range });
  // The intervals across each edge: one instant at the start, one at the end
  // when the period has ended, and the open ones (the page asks for those too).
  const atFrom = useActivities({ vehicleId, from: range.from, to: range.from, limit: 50 });
  const atTo = useActivities(
    { vehicleId, from: range.to, to: range.to, limit: 50 },
    { enabled: to < now }
  );
  const open = useActivities({ vehicleId, active: true, limit: 10 });

  const totals = useMemo(() => {
    const edges = [atFrom.data?.data, to < now ? atTo.data?.data : [], open.data?.data].flatMap(
      (rows) => rows ?? []
    );
    return periodTotals(summary.data?.data ?? [], edges, { from: Date.parse(range.from), to, now });
  }, [summary.data, atFrom.data, atTo.data, open.data, range.from, to, now]);

  return { totals, isLoading: summary.isLoading };
}
