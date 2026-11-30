export type { Trip, TripDetail, TripType } from './api';

import type { TripType } from './api';

export type { TripsQueryParams, UpdateTripParams } from './api';

export const TRIP_TYPE_KEYS = {
  UNCLASSIFIED: 'trips.types.unclassified',
  BUSINESS: 'trips.types.business',
  PERSONAL: 'trips.types.personal',
  COMMUTE: 'trips.types.commute',
} as const satisfies Record<TripType, string>;
