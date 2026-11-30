import { useMemo } from 'react';
import { FEED_EVENT_TYPES, TRIPS } from '@/components/timeline/families';
import { eventSpan } from '@/lib/eventDetail';
import type { Event, Trip } from '@/types';
import { useEvents } from './useEvents';
import { useTrips } from './useTrips';

/**
 * One feed out of two endpoints.
 *
 * Trips and events are separate records with separate endpoints, and a reader
 * looking at a Tuesday does not care which table a line came out of: the
 * speeding stretch belongs between the trip it happened on and the refuel that
 * followed. So both are fetched for the period and merged.
 *
 * Merged by when things *began*, not by the row's own timestamp. The
 * calculators stamp a span event with the moment it finished — see
 * `eventSpan` — so ordering by `timestamp` puts an hour-long idle after the
 * trip that started while it was still running.
 *
 * One page of each rather than infinite scroll. A period is the unit here;
 * somebody who has reached the end of a hundred rows wants a narrower period,
 * not a hundred more, and the filter above the list is the way to get it.
 */

export type TimelineItem =
  | { kind: 'trip'; id: string; at: number; trip: Trip }
  | { kind: 'event'; id: string; at: number; event: Event };

const EVENT_LIMIT = 100;
const TRIP_LIMIT = 50;

interface TimelineOptions {
  from: string;
  to: string;
  /** Filter values — event types and `TRIPS`. Empty means everything. */
  selected: ReadonlySet<string>;
  /** Off while the tab is not the one being looked at. */
  isEnabled?: boolean;
}

export function useTimeline({ from, to, selected, isEnabled = true }: TimelineOptions) {
  const isEverything = selected.size === 0;
  const wantsTrips = isEverything || selected.has(TRIPS);

  const types = useMemo(() => {
    const wanted = isEverything
      ? FEED_EVENT_TYPES
      : FEED_EVENT_TYPES.filter((type) => selected.has(type));
    return wanted.join(',');
  }, [isEverything, selected]);

  const wantsEvents = types.length > 0;
  const events = useEvents({ from, to, types, limit: EVENT_LIMIT }, isEnabled && wantsEvents);
  const trips = useTrips({ from, to, limit: TRIP_LIMIT }, isEnabled && wantsTrips);

  const items = useMemo<TimelineItem[]>(() => {
    const merged: TimelineItem[] = [];

    if (wantsEvents) {
      for (const event of events.data?.data ?? []) {
        merged.push({
          kind: 'event',
          id: event.id,
          at: new Date(eventSpan(event).startedAt).getTime(),
          event,
        });
      }
    }

    if (wantsTrips) {
      for (const trip of trips.data?.data ?? []) {
        merged.push({ kind: 'trip', id: trip.id, at: new Date(trip.startTime).getTime(), trip });
      }
    }

    // Newest first. A row whose timestamp will not parse sorts as the epoch,
    // so it sinks to the bottom instead of landing wherever NaN comparisons
    // happen to leave it.
    const when = (item: TimelineItem) => (Number.isNaN(item.at) ? 0 : item.at);
    return merged.sort((a, b) => when(b) - when(a));
  }, [events.data, trips.data, wantsEvents, wantsTrips]);

  // A query that is switched off is not loading and has nothing to say about
  // whether the screen is ready; only the ones actually asked for count.
  const active = [...(wantsEvents ? [events] : []), ...(wantsTrips ? [trips] : [])];

  return {
    items,
    isLoading: active.some((query) => query.isLoading),
    isFetching: active.some((query) => query.isFetching),
    refetch: () => {
      for (const query of active) void query.refetch();
    },
  };
}
