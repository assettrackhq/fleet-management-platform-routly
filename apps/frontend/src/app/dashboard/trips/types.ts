import type { ParseKeys } from 'i18next';
import type { ExpenseType, TripType } from '@/lib/api';

// Keys rather than labels: these are module constants, so they cannot call the
// translator themselves — the select and the badge that render them do, the
// same arrangement `useLocalisedOptions` uses for option lists. Typed as
// `ParseKeys` so a key that does not exist is a compile error and not a raw
// `trips.tripTypes.TOLL` rendered into a dropdown.
export const TRIP_TYPE_LABELS: Record<TripType, ParseKeys> = {
  UNCLASSIFIED: 'trips.tripTypes.UNCLASSIFIED',
  BUSINESS: 'trips.tripTypes.BUSINESS',
  PERSONAL: 'trips.tripTypes.PERSONAL',
  COMMUTE: 'trips.tripTypes.COMMUTE',
};

export const EXPENSE_TYPE_LABELS: Record<ExpenseType, ParseKeys> = {
  TOLL: 'trips.expenseTypes.TOLL',
  PARKING: 'trips.expenseTypes.PARKING',
  FUEL: 'trips.expenseTypes.FUEL',
  MEAL: 'trips.expenseTypes.MEAL',
  OTHER: 'trips.expenseTypes.OTHER',
};

// What a badge looks like. A trip type and an expense type are categories, not
// severities, so they use the categorical hues rather than the four signal
// colours — the same set `lib/eventAppearance.ts` draws an event with.
//
// These were Tailwind 100/700 pairs. Four of the nine carried a `dark:`
// variant and five did not, so in dark mode a toll chip rendered as a near
// white block with dark purple on it, the brightest thing on the row. The
// tokens hold a value per mode, which is why one class pair is now enough.
export const TRIP_TYPE_COLORS: Record<TripType, string> = {
  UNCLASSIFIED: 'bg-muted text-muted-foreground',
  BUSINESS: 'bg-event-blue/12 text-event-blue',
  PERSONAL: 'bg-event-green/12 text-event-green',
  COMMUTE: 'bg-event-orange/12 text-event-orange',
};

export const EXPENSE_TYPE_COLORS: Record<ExpenseType, string> = {
  TOLL: 'bg-event-purple/12 text-event-purple',
  PARKING: 'bg-event-blue/12 text-event-blue',
  FUEL: 'bg-event-yellow/12 text-event-yellow',
  MEAL: 'bg-event-green/12 text-event-green',
  OTHER: 'bg-muted text-muted-foreground',
};

// Filter state interface (supports multi-select)
export interface TripFiltersState {
  vehicleIds: string[];
  tripTypes: TripType[];
  groupId: string | null;
  driverId: string | null;
  minDistance: number | null;
  from: string | null;
  to: string | null;
}

export const NO_TRIP_FILTERS: TripFiltersState = {
  vehicleIds: [],
  tripTypes: [],
  groupId: null,
  driverId: null,
  minDistance: null,
  from: null,
  to: null,
};

/** How many filters are set (the period counts once): the badge on a phone's Filters button. */
export function countTripFilters(filters: TripFiltersState): number {
  return [
    filters.vehicleIds.length > 0,
    filters.tripTypes.length > 0,
    filters.groupId !== null,
    filters.driverId !== null,
    filters.minDistance !== null,
    filters.from !== null || filters.to !== null,
  ].filter(Boolean).length;
}

/** Flat sortable table or day-grouped logbook. */
export type TripLayout = 'table' | 'days';

/** What the trip columns need from the page: links, edits and checks. */
export interface TripColumnDeps {
  /** The `?list=` key row links carry for the full page's prev/next walk. */
  listKey: string;
  onTypeChange: (tripId: string, type: TripType) => void;
  selectedIds: Set<string>;
  onToggleSelect: (tripId: string) => void;
  onToggleSelectPage: () => void;
  pageIds: string[];
  /** The loaded trips cover more than one day, so Start and End carry the date. */
  withDate: boolean;
}

/** The logbook's id in the column preferences. */
export const TRIPS_TABLE_ID = 'trips';
