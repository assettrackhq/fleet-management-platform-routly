export type { FuelEventRow, FuelOverviewRow } from './api';

type FuelGroupBy = 'vehicle' | 'driver' | 'group' | 'date';

type FuelEventType = 'FUEL_FILL' | 'FUEL_DRAIN';
type FuelBucket = 'day' | 'week';

export interface FuelOverviewParams {
  from: string;
  to: string;
  groupBy?: FuelGroupBy;
  vehicleId?: string;
  groupId?: string;
  driverId?: string;
}

export interface FuelEventsParams {
  page?: number;
  limit?: number;
  from: string;
  to: string;
  type?: FuelEventType;
  vehicleId?: string;
  suddenOnly?: boolean;
}

export interface FuelTimeseriesParams {
  vehicleId: string;
  from: string;
  to: string;
  bucket?: FuelBucket;
}
