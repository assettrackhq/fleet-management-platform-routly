import { request, sdk } from './client';
import type { FuelRecalculation } from './fuelRecalculation';

/** One run of trip detection over a past period (#115); the same job shape as fuel's. */
export type TripRecalculation = FuelRecalculation;

/** Starts recalculating one unit's trips for a period; it runs in the background. */
export async function startTripRecalculation(body: {
  vehicleId: string;
  from: string;
  to: string;
}): Promise<TripRecalculation> {
  return request(sdk.POST('/v1/trips/recalculations', { body }));
}

/** The organisation's latest trip recalculation, or null when there is none. */
export async function getTripRecalculation(): Promise<TripRecalculation | null> {
  const response = await request(sdk.GET('/v1/trips/recalculations/current'));
  return response.status ?? null;
}
