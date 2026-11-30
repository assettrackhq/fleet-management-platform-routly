import type { paths } from '@routly/sdk';
import type { PlaceName } from './fleet';

export type TripType = 'UNCLASSIFIED' | 'BUSINESS' | 'PERSONAL' | 'COMMUTE';
export type ExpenseType = 'TOLL' | 'PARKING' | 'FUEL' | 'MEAL' | 'OTHER';

export interface TripExpense {
  id: string;
  tripId: string;
  type: ExpenseType;
  amount: number;
  currency: string;
  description?: string;
  receiptUrl?: string;
  createdAt: string;
  updatedAt: string;
}

// The contract marks the nested vehicle/driver optional; screens read them
// directly off a listed trip, so this stays hand-written until the schema does.
export interface TripResponse {
  id: string;
  vehicleId: string;
  vehicle: { id: string; name: string; plateNumber: string };
  driverId?: string;
  driver?: { id: string; name: string };
  startTime: string;
  endTime: string;
  distance: number;
  duration: number;
  maxSpeed: number;
  avgSpeed: number;
  /** Litres burnt; null without a fuel sensor or enough readings. */
  fuelUsed?: number | null;
  startAddress?: string;
  endAddress?: string;
  /** The fleet's own name for the spot, where it has one. Beats the address. */
  startPlace?: PlaceName | null;
  endPlace?: PlaceName | null;
  tripType: TripType;
  tripCategory?: string;
  /** Non-deleted record notes on the trip. */
  notesCount?: number;
  tags: string[];
  expenseCount: number;
  createdAt: string;
  /** Present only when requested (`withDrivingScore=true`). */
  drivingScore?: {
    violations: number;
    cost: number;
    score: number | null;
    level: 'excellent' | 'good' | 'average' | 'poor' | null;
  } | null;
  /** Present only when requested (`sensorStats=`): one entry per requested key (#265). */
  sensorStats?: SensorStatValues;
}

/** Sensor statistics over a record's window, by `<sensor type>.<statistic>`. */
export type SensorStatValues = Record<string, { value: number | null; unit: string | null }>;

// Playback treats every track point as complete (course included); the
// contract leaves course nullable, so this stays hand-written too.
export interface TrackPoint {
  timestamp: string;
  lat: number;
  lon: number;
  speed: number;
  course: number;
}

export interface TripDetailResponse extends Omit<TripResponse, 'driver'> {
  driver?: { id: string; name: string; phone?: string; email?: string };
  expenses: TripExpense[];
  track: TrackPoint[];
  totalExpenses: number;
  reimbursement?: number;
  mileageRate?: number;
}

export interface TripsQueryParams {
  /** `nextCursor` of the page before, for the same filters and order. */
  cursor?: string;
  limit?: number;
  vehicleId?: string; // Single vehicle (backwards compat)
  vehicleIds?: string[]; // Multiple vehicles
  groupId?: string;
  driverId?: string;
  tripType?: TripType; // Single type (backwards compat)
  tripTypes?: TripType[]; // Multiple types
  from?: string;
  to?: string;
  minDistance?: number;
  /** Server-side row order; the score column stays unsortable (computed per page). */
  sort?: NonNullable<paths['/v1/trips']['get']['parameters']['query']>['sort'];
  dir?: 'asc' | 'desc';
  /** Include per-trip Driving Score; the list stays usable without it. */
  withDrivingScore?: boolean;
  /** `<sensor type>.<statistic>` keys to compute over each trip (#265). */
  sensorStats?: string[];
}

export type UpdateTripInput =
  paths['/v1/trips/{id}']['patch']['requestBody']['content']['application/json'];

export type CreateExpenseInput =
  paths['/v1/trips/{id}/expenses']['post']['requestBody']['content']['application/json'];
