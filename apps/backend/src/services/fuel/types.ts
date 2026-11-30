import type { Prisma } from '@prisma/client';
import type { FuelEventDir, FuelEventSort } from './eventSort.js';

export type FuelQualityLabel = 'GOOD' | 'LIMITED' | 'NO_DATA';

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
  /** Set on vehicle rows: from the level sensor, or by the unit's rate norm (#114). */
  consumptionMethod?: 'sensor' | 'rate';
}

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

export interface FuelEventRow {
  id: string;
  type: string;
  timestamp: Date;
  vehicleId: string;
  vehicleName: string;
  driverName?: string | null;
  lat?: number | null;
  lon?: number | null;
  volume?: number | null;
  data: Record<string, unknown>;
}

export interface FuelEventQueryFilters {
  from: Date;
  to: Date;
  type?: string;
  vehicleId?: string;
  /** RBAC: restrict to this set of vehicle ids (grant-limited USERs). */
  vehicleIds?: string[];
  groupId?: string;
  driverId?: string;
  organizationId?: string;
  minVolume?: number;
  suddenOnly?: boolean;
  sort?: FuelEventSort;
  dir?: FuelEventDir;
}

export interface FuelEventRawRow {
  id: string;
  type: string;
  timestamp: Date | string;
  vehicleId: string;
  vehicleName: string;
  driverName: string | null;
  lat: number | null;
  lon: number | null;
  data: Prisma.JsonValue | null;
  volume: number | null;
  drainType: string | null;
}

export interface AggregateRow extends FuelOverviewRow {
  _avgSum: number;
  _avgCount: number;
}
