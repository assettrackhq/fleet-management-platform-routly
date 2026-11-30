import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/** A telemetry channel the fleet actually reports, and how to render it. */
export interface SensorChannel {
  key: string;
  unit: string | null;
  kind: 'number' | 'boolean';
  precision: number;
}

export interface LiveEvent {
  id: string;
  type: string;
  timestamp: string;
  data?: Record<string, unknown> | null;
}

/** What to call a position: the fleet's own name for it, or a geocoded address. */
export interface PlaceName {
  label: string;
  source: 'geofence' | 'address';
  geofenceId?: string;
}

export type FleetLiveResponse =
  paths['/v1/fleet/live']['get']['responses'][200]['content']['application/json'];
export type LiveVehicle = FleetLiveResponse['vehicles'][number];

export interface FleetLiveParams {
  search?: string;
  groupId?: string;
  status?: LiveVehicle['status'];
  /** Only units holding any of these active states: slugs, comma-joined. */
  state?: string;
  /** Narrows the snapshot to named vehicles — one card asking for one vehicle. */
  vehicleIds?: string[];
  limit?: number;
}

/**
 * The fleet as it is right now — current sensor readings, derived status and
 * the last event per vehicle. Distinct from `getVehicles`, which aggregates a
 * period and therefore describes the past.
 */
export async function getFleetLive(params: FleetLiveParams = {}): Promise<FleetLiveResponse> {
  const { vehicleIds, ...rest } = params;
  return request(
    sdk.GET('/v1/fleet/live', {
      params: {
        query: { ...rest, vehicleIds: vehicleIds?.length ? vehicleIds.join(',') : undefined },
      },
    })
  );
}
