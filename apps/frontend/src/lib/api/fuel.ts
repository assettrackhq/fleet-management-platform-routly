import type { paths } from '@routly/sdk';
import { toDateInputValue } from '@/lib/dates';
import { downloadBlobFile } from '@/lib/download';
import { downloadBlob, request, sdk } from './client';
import type { PaginatedResponse } from './types';

export type FuelGroupBy = 'vehicle' | 'driver' | 'group' | 'date';
export type FuelQualityLabel = 'GOOD' | 'LIMITED' | 'NO_DATA';
export type FuelEventType = 'FUEL_FILL' | 'FUEL_DRAIN';
type FuelBucket = 'day' | 'week';

// The fuel-report schemas in the OpenAPI document omit the querystring and
// leave several fields optional that screens read directly, so these stay
// hand-written until the schema does. FuelQualityResponse is the exception:
// its shape matches the contract exactly.
export interface FuelOverviewRow {
  groupKey: string;
  groupLabel: string;
  vehicleId?: string;
  driverId?: string | null;
  groupId?: string | null;
  date?: string;
  fuelConsumed: number;
  distance: number;
  lPer100Km: number | null;
  avgFuelLevel: number | null;
  fuelCost: number | null;
  fillCount: number;
  drainCount: number;
  suddenDrainCount: number;
  quality: FuelQualityLabel;
  /** Vehicle rows: from the level sensor, or by the unit's rate norm (#114). */
  consumptionMethod?: 'sensor' | 'rate';
}

export interface FuelOverviewResponse {
  from: string;
  to: string;
  groupBy: FuelGroupBy;
  pricePerLiter: number;
  currency: string;
  totals: FuelOverviewRow;
  rows: FuelOverviewRow[];
}

export interface FuelEventRow {
  id: string;
  type: FuelEventType;
  timestamp: string;
  vehicleId: string;
  vehicleName: string;
  driverName?: string | null;
  lat?: number | null;
  lon?: number | null;
  volume?: number | null;
  data: Record<string, unknown>;
}

export type FuelEventsResponse = PaginatedResponse<FuelEventRow>;

export interface FuelTimeseriesPoint {
  bucket: string;
  fuelConsumed: number;
  distance: number;
  lPer100Km: number | null;
  avgFuelLevel: number | null;
  fuelCost: number | null;
  fillCount: number;
  drainCount: number;
  suddenDrainCount: number;
}

export interface FuelTimeseriesResponse {
  vehicleId: string;
  vehicleName: string;
  bucket: FuelBucket;
  from: string;
  to: string;
  pricePerLiter: number;
  currency: string;
  rows: FuelTimeseriesPoint[];
}

export type FuelQualityResponse =
  paths['/v1/fuel/quality']['get']['responses'][200]['content']['application/json'];

export type FuelOverviewParams = paths['/v1/fuel/overview']['get']['parameters']['query'];

export type FuelEventsParams = paths['/v1/fuel/events']['get']['parameters']['query'];

export type FuelTimeseriesParams = paths['/v1/fuel/timeseries']['get']['parameters']['query'];

export type FuelQualityParams = paths['/v1/fuel/quality']['get']['parameters']['query'];

export async function getFuelOverview(params: FuelOverviewParams): Promise<FuelOverviewResponse> {
  const data = await request(sdk.GET('/v1/fuel/overview', { params: { query: params } }));
  return data as FuelOverviewResponse;
}

export async function getFuelEvents(params: FuelEventsParams): Promise<FuelEventsResponse> {
  const data = await request(sdk.GET('/v1/fuel/events', { params: { query: params } }));
  return data as unknown as FuelEventsResponse;
}

export async function getFuelTimeseries(
  params: FuelTimeseriesParams
): Promise<FuelTimeseriesResponse> {
  const data = await request(sdk.GET('/v1/fuel/timeseries', { params: { query: params } }));
  return data as FuelTimeseriesResponse;
}

export async function getFuelQuality(params: FuelQualityParams): Promise<FuelQualityResponse> {
  return request(sdk.GET('/v1/fuel/quality', { params: { query: params } }));
}

async function exportFuelOverview(
  params: FuelOverviewParams & { format: 'csv' | 'xlsx' | 'pdf' }
): Promise<Blob> {
  return downloadBlob(
    sdk.GET('/v1/fuel/overview/export', { params: { query: params }, parseAs: 'blob' })
  );
}

async function exportFuelEvents(
  params: FuelEventsParams & { format: 'csv' | 'xlsx' | 'pdf' }
): Promise<Blob> {
  return downloadBlob(
    sdk.GET('/v1/fuel/events/export', { params: { query: params }, parseAs: 'blob' })
  );
}

export async function downloadFuelOverview(
  params: FuelOverviewParams & { format: 'csv' | 'xlsx' | 'pdf' }
): Promise<void> {
  const blob = await exportFuelOverview(params);
  const extension = params.format === 'xlsx' ? 'xlsx' : params.format === 'pdf' ? 'pdf' : 'csv';
  const filename = `fuel-overview-${toDateInputValue(new Date())}.${extension}`;

  downloadBlobFile(blob, filename);
}

export async function downloadFuelEvents(
  params: FuelEventsParams & { format: 'csv' | 'xlsx' | 'pdf' }
): Promise<void> {
  const blob = await exportFuelEvents(params);
  const extension = params.format === 'xlsx' ? 'xlsx' : params.format === 'pdf' ? 'pdf' : 'csv';
  const filename = `fuel-events-${toDateInputValue(new Date())}.${extension}`;

  downloadBlobFile(blob, filename);
}
