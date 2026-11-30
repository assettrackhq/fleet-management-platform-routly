/** Where a journal row comes from. Alerts are a source, not a second list. */
export const JOURNAL_SOURCES = ['activity', 'event', 'alert'] as const;

/**
 * The trip and its edges. Trips have their own section, so the journal leaves
 * them out unless a type filter or `withTrips` asks for them.
 */
export const TRIP_TYPES = ['trip', 'TRIP_START', 'TRIP_END'] as const;

/**
 * Point events that mark an edge of an activity type. Inside an interval of
 * that type they repeat what the interval says, so the journal drops them.
 */
export const EDGE_OF: Record<string, string> = {
  TRIP_START: 'trip',
  TRIP_END: 'trip',
  IDLE_START: 'idle',
  IDLE_END: 'idle',
  SPEEDING_START: 'speeding',
  SPEEDING_END: 'speeding',
  PARKING: 'parking',
  STOP: 'stop',
  OFFLINE_START: 'offline',
};

/** What the journal SQL reads from a parsed request. */
export interface JournalQuery {
  limit: number;
  /** Opaque `nextCursor` of the page before; absent for the first. */
  cursor?: string;
  types?: string[];
  sources?: Array<(typeof JOURNAL_SOURCES)[number]>;
  severity?: string;
  active?: boolean;
  driverId?: string;
  geofenceId?: string;
  withTrips?: boolean;
  from?: Date;
  to?: Date;
}

/** Who may see what: the organisation, and the vehicle set when one narrows it. */
export interface JournalScope {
  organizationId: string;
  /** Null when nothing narrows the organisation. Empty matches nothing. */
  vehicleIds: string[] | null;
}
