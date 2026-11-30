// Report Types

import type { EventDomain } from '@routly/shared';

export type { ReportType } from '@/lib/api/types';

export type RowGroupBy = 'vehicle' | 'group' | 'driver' | 'date';

export type MetricType =
  | 'eventCount'
  | 'tripCount'
  | 'totalDistance'
  | 'maxSpeed'
  | 'ecoScore'
  | 'drivingScore'
  | 'speedingCount'
  | 'harshAccelerationCount'
  | 'harshBrakingCount'
  | 'harshCorneringCount'
  | 'idleCount'
  | 'totalIdleDuration'
  | 'fuelFillCount'
  | 'fuelDrainCount';

export type EventType = string;

export interface DateRange {
  from: string;
  to: string;
}

// Event types, dynamic API slugs narrowed to DB codes at the builder boundary.
export interface EventTypeOption {
  id: EventType;
  label: string;
  description: string;
  domain?: EventDomain;
}
