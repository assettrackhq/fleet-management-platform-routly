import type { paths } from '@routly/sdk';
import { downloadBlob, request, requestEmpty, sdk } from './client';
import type {
  CreateExpenseInput,
  TripDetailResponse,
  TripExpense,
  TripResponse,
  TripsQueryParams,
  TripType,
  UpdateTripInput,
} from './tripTypes';
import type { CursorResponse } from './types';

export type {
  CreateExpenseInput,
  ExpenseType,
  SensorStatValues,
  TrackPoint,
  TripDetailResponse,
  TripExpense,
  TripResponse,
  TripsQueryParams,
  TripType,
  UpdateTripInput,
} from './tripTypes';

// ============================================
// API Functions
// ============================================

export async function getTrips(
  params: TripsQueryParams = {}
): Promise<CursorResponse<TripResponse>> {
  // Convert arrays to comma-separated strings for query params
  const queryParams = {
    ...params,
    vehicleIds: params.vehicleIds?.join(','),
    tripTypes: params.tripTypes?.join(','),
    sensorStats: params.sensorStats?.length ? params.sensorStats.join(',') : undefined,
  };
  const data = await request(sdk.GET('/v1/trips', { params: { query: queryParams } }));
  return data as CursorResponse<TripResponse>;
}

/** `sensorStats`: the same `<sensor type>.<statistic>` keys the list takes (#269). */
export async function getTrip(id: string, sensorStats?: string[]): Promise<TripDetailResponse> {
  const query = sensorStats?.length ? { sensorStats: sensorStats.join(',') } : undefined;
  const data = await request(sdk.GET('/v1/trips/{id}', { params: { path: { id }, query } }));
  return data as unknown as TripDetailResponse;
}

export async function updateTrip(id: string, data: UpdateTripInput): Promise<TripResponse> {
  const updated = await request(
    sdk.PATCH('/v1/trips/{id}', { params: { path: { id } }, body: data })
  );
  return updated as unknown as TripResponse;
}

export async function createExpense(
  tripId: string,
  data: CreateExpenseInput
): Promise<TripExpense> {
  const expense = await request(
    sdk.POST('/v1/trips/{id}/expenses', {
      params: { path: { id: tripId } },
      body: data,
    })
  );
  return expense as TripExpense;
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<void> {
  return requestEmpty(
    sdk.DELETE('/v1/trips/{id}/expenses/{expenseId}', {
      params: { path: { id: tripId, expenseId } },
    })
  );
}

type TripExportQuery = NonNullable<paths['/v1/trips/export']['get']['parameters']['query']>;

export async function exportTrips(params: {
  from: string;
  to: string;
  vehicleId?: string;
  vehicleIds?: string[];
  tripType?: TripType;
  tripTypes?: TripType[];
  driverId?: string;
  groupId?: string;
  minDistance?: number;
  tripIds?: string[];
  format?: 'csv' | 'pdf';
  /** Column keys of the logbook table, in its order; the server drops the rest. */
  columns?: string[];
  sort?: TripExportQuery['sort'];
  dir?: TripExportQuery['dir'];
}): Promise<Blob> {
  const { format = 'csv', ...filters } = params;
  const queryParams = {
    ...filters,
    // Comma-joined: the route documents these as strings, and an array
    // serialises as repeated params, which it refuses with a 400.
    vehicleIds: params.vehicleIds?.join(','),
    tripTypes: params.tripTypes?.join(','),
    tripIds: params.tripIds?.join(','),
    columns: params.columns?.join(','),
    format,
  };
  return downloadBlob(
    sdk.GET('/v1/trips/export', { params: { query: queryParams }, parseAs: 'blob' })
  );
}

export type BulkClassifyResponse =
  paths['/v1/trips/bulk-classify']['post']['responses'][200]['content']['application/json'];

/** Set one type on up to 100 trips. Fails whole when any id is unknown. */
export async function bulkClassifyTrips(
  tripIds: string[],
  tripType: TripType
): Promise<BulkClassifyResponse> {
  return request(
    sdk.POST('/v1/trips/bulk-classify', {
      body: { tripIds, tripType },
    })
  );
}

export type TripsSummary =
  paths['/v1/trips/summary']['get']['responses'][200]['content']['application/json'];

/** Count, kilometres and time for the trips that started in a window. */
export async function getTripsSummary(params: {
  from: string;
  to: string;
  vehicleId?: string;
  vehicleIds?: string[];
  tripTypes?: TripType[];
  driverId?: string;
  groupId?: string;
  minDistance?: number;
}): Promise<TripsSummary> {
  return request(
    sdk.GET('/v1/trips/summary', {
      params: {
        query: {
          ...params,
          vehicleIds: params.vehicleIds?.join(','),
          tripTypes: params.tripTypes?.join(','),
        },
      },
    })
  );
}
