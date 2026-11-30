/**
 * Everything that can appear on the timeline, grouped by what it is about.
 *
 * Twenty filters in one list is a wall, and the reader almost never wants one
 * type — they want "safety" or "fuel" and then, sometimes, one line of it. So
 * the picker offers the group and the types inside it, and the group is the
 * thing most people will ever tap.
 *
 * Trips are the exception and the odd one out. The backend emits TRIP_START
 * and TRIP_END like any other event, but a trip also exists as a record of its
 * own with addresses, a classification, expenses and a detail screen behind
 * it. Showing both means every journey appears three times. So the two trip
 * events are kept off the feed entirely and `TRIPS` stands in for them — it
 * reads as one more filter and comes from `/v1/trips`.
 */

type FamilyId = 'trips' | 'safety' | 'stops' | 'fuel' | 'zones' | 'other';

/** Not an `EventType`: the pseudo-type that means "the trips themselves". */
export const TRIPS = 'TRIPS';

export interface Family {
  id: FamilyId;
  labelKey: string;
  types: readonly string[];
}

export const FAMILIES: readonly Family[] = [
  { id: 'trips', labelKey: 'timeline.families.trips', types: [TRIPS] },
  {
    id: 'safety',
    labelKey: 'timeline.families.safety',
    types: [
      'SPEEDING_START',
      'SPEEDING_END',
      'GEOFENCE_SPEEDING',
      'HARSH_ACCELERATION',
      'HARSH_BRAKING',
      'HARSH_CORNERING',
    ],
  },
  {
    id: 'stops',
    labelKey: 'timeline.families.stops',
    types: ['IDLE_START', 'IDLE_END', 'STOP', 'PARKING'],
  },
  {
    id: 'fuel',
    labelKey: 'timeline.families.fuel',
    types: ['FUEL_FILL', 'FUEL_DRAIN', 'LOW_FUEL'],
  },
  {
    id: 'zones',
    labelKey: 'timeline.families.zones',
    types: ['GEOFENCE_ENTER', 'GEOFENCE_EXIT', 'GEOFENCE_DWELL_MIN', 'GEOFENCE_DWELL_MAX'],
  },
  { id: 'other', labelKey: 'timeline.families.other', types: ['DRIVER_CHANGED', 'ENGINE_HOURS'] },
];

/**
 * Every event type the feed will ask for, which is all of them bar the two
 * trips stand in for.
 *
 * Asked for by name rather than left off the query: `GET /v1/events` with no
 * type filter answers with TRIP_START and TRIP_END as well, so "no filter"
 * would be the one case where journeys appeared twice.
 */
export const FEED_EVENT_TYPES: readonly string[] = FAMILIES.flatMap((family) =>
  family.types.filter((type) => type !== TRIPS)
);

/** Every filter value, trips included. What "nothing chosen" is equivalent to. */
export const ALL_FILTERS: readonly string[] = FAMILIES.flatMap((family) => family.types);
