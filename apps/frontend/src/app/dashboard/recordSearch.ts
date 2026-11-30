/** The dashboard search params the side panel owns. */
export interface RecordSearch {
  record?: string;
  tab?: string;
  vehicle?: string;
}

/**
 * The search params after the panel opens on a record, moves to another, or
 * closes.
 *
 * `?record=` is the panel and `?tab=` is the page inside it, so closing takes
 * both. The tab survives a move to another record: the reader walking rows on
 * Timeline meant to stay on Timeline.
 *
 * `?vehicle=` is the older param a vehicle page uses to point the map at one
 * unit, and it seeds the selection on arrival. It goes the moment the reader
 * picks anything: left in place, a reload re-selects the unit the link asked
 * for, which by then is a different row from the one the panel is open on.
 */
export function recordSearch<T extends RecordSearch>(previous: T, record: string | null): T {
  return {
    ...previous,
    record: record ?? undefined,
    tab: record ? previous.tab : undefined,
    vehicle: undefined,
  };
}
