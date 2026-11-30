import type { JournalQuery, JournalSource, Severity } from '@/lib/api';

/** What the reader has narrowed the journal to. Dates are `YYYY-MM-DD`, local. */
export interface JournalFilters {
  vehicleIds: string[];
  types: string[];
  sources: JournalSource[];
  groupId: string | null;
  driverId: string | null;
  severity: Severity | null;
  /** Only what is still going on. */
  active: boolean;
  from: string | null;
  to: string | null;
}

export const NO_FILTERS: JournalFilters = {
  vehicleIds: [],
  types: [],
  sources: [],
  groupId: null,
  driverId: null,
  severity: null,
  active: false,
  from: null,
  to: null,
};

/** Everything one journal table shows: the filters and the panel. The order is the server's, newest first. */
export interface JournalViewState {
  filters: JournalFilters;
  /** The open row, as `journalRowKey` writes it. */
  record: string | null;
  tab: string;
}

const JOURNAL_PAGE_SIZE = 50;

/** A table with nothing chosen yet: no filters, no panel. */
export const INITIAL_VIEW: JournalViewState = {
  filters: NO_FILTERS,
  record: null,
  tab: 'home',
};

const startOfDay = (day: string) => new Date(`${day}T00:00:00`).toISOString();
const endOfDay = (day: string) => new Date(`${day}T23:59:59.999`).toISOString();

/**
 * The request for the first page: the screen's fixed scope (a vehicle, a geofence)
 * under the reader's filters. A scope key always wins over a filter of the
 * same name, so a vehicle tab cannot be talked into showing another vehicle.
 */
export function toJournalQuery(scope: JournalQuery, state: JournalViewState): JournalQuery {
  const { filters } = state;
  return {
    ...(filters.vehicleIds.length > 0 && { vehicleIds: filters.vehicleIds }),
    ...(filters.types.length > 0 && { types: filters.types }),
    ...(filters.sources.length > 0 && { sources: filters.sources }),
    ...(filters.groupId && { groupId: filters.groupId }),
    ...(filters.driverId && { driverId: filters.driverId }),
    ...(filters.severity && { severity: filters.severity }),
    ...(filters.active && { active: true }),
    ...(filters.from && { from: startOfDay(filters.from) }),
    ...(filters.to && { to: endOfDay(filters.to) }),
    ...scope,
    limit: JOURNAL_PAGE_SIZE,
  };
}

/** How many filters are set (the period counts once): the badge on a phone's Filters button. */
export function countFilters(filters: JournalFilters): number {
  return [
    filters.vehicleIds.length > 0,
    filters.types.length > 0,
    filters.sources.length > 0,
    filters.groupId !== null,
    filters.driverId !== null,
    filters.severity !== null,
    filters.active,
    filters.from !== null || filters.to !== null,
  ].filter(Boolean).length;
}

export function hasFilters(filters: JournalFilters): boolean {
  return (
    filters.vehicleIds.length > 0 ||
    filters.types.length > 0 ||
    filters.sources.length > 0 ||
    filters.groupId !== null ||
    filters.driverId !== null ||
    filters.severity !== null ||
    filters.active ||
    filters.from !== null ||
    filters.to !== null
  );
}
