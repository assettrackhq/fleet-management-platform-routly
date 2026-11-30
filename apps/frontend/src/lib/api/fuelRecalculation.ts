import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

type CurrentResponse =
  paths['/v1/fuel/recalculations/current']['get']['responses'][200]['content']['application/json'];

/** One run of fill and drain detection over a past period (#114). */
export type FuelRecalculation = NonNullable<CurrentResponse['status']>;

/** Starts recalculating one unit's fills and drains for a period; it runs in the background. */
export async function startFuelRecalculation(body: {
  vehicleId: string;
  from: string;
  to: string;
}): Promise<FuelRecalculation> {
  return request(sdk.POST('/v1/fuel/recalculations', { body }));
}

/** The organisation's latest recalculation, or null when there is none. */
export async function getFuelRecalculation(): Promise<FuelRecalculation | null> {
  const response = await request(sdk.GET('/v1/fuel/recalculations/current'));
  return response.status ?? null;
}
