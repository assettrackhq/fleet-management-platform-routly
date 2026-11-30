import { z } from 'zod';
import { type VehicleStatus, VehicleStatuses } from '../telemetry.js';
import { queryBoolean } from './query.js';

// ============================================
// Vehicle Status
// ============================================

// The vocabulary, its labels and its colours live in `../telemetry.ts`, which
// carries no zod dependency — the mobile app imports it directly rather than
// bundling a schema library to colour a dot.
export {
  AssetClasses,
  statusesFor,
  VehicleStatusColors,
  VehicleStatuses,
  vehicleStatusLabel,
} from '../telemetry.js';
export type { VehicleStatus };

export const VehicleStatusSchema = z.enum(VehicleStatuses);

// ============================================
// Vehicle Profile
// ============================================

/** What kind of vehicle a unit is. Independent of its asset class. */
export const VehicleTypes = [
  'CAR',
  'VAN',
  'TRUCK',
  'BUS',
  'TRAILER',
  'MACHINERY',
  'OTHER',
] as const;
export type VehicleType = (typeof VehicleTypes)[number];

/** What a powered unit runs on. An unpowered unit has none. */
export const FuelTypes = ['PETROL', 'DIESEL', 'LPG', 'CNG', 'ELECTRIC', 'HYBRID', 'OTHER'] as const;
export type FuelType = (typeof FuelTypes)[number];

// ============================================
// Vehicle Query Parameters
// ============================================

export const VehiclesQueryParamsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().optional(),
  groupId: z.string().uuid().optional(),
  driverId: z.string().uuid().optional(),
  isActive: queryBoolean.optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(), // YYYY-MM-DD (single day)
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(), // YYYY-MM-DD (range start)
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(), // YYYY-MM-DD (range end, inclusive)
  status: VehicleStatusSchema.optional(),
  sort: z
    .enum(['name', 'status', 'lastSeen', 'speed', 'trips', 'distance', 'driver', 'driverSince'])
    .optional(),
  dir: z.enum(['asc', 'desc']).optional(),
});

// Input type (before defaults applied)
export type VehiclesQueryParamsInput = {
  page?: number;
  limit?: number;
  search?: string;
  groupId?: string;
  driverId?: string;
  isActive?: boolean;
  date?: string;
  from?: string;
  to?: string;
  status?: VehicleStatus;
  /** An active state's slug: a system state or a configured event type. */
  state?: string;
  /** Server-side row order. Every column the list can be ordered by. */
  sort?: 'name' | 'status' | 'lastSeen' | 'speed' | 'trips' | 'distance' | 'driver' | 'driverSince';
  dir?: 'asc' | 'desc';
};

export type VehiclesQueryParams = z.infer<typeof VehiclesQueryParamsSchema>;

// ============================================
// Fuel sensor calibration
// ============================================

/**
 * One point of a `raw` fuel sensor's calibration curve.
 *
 * It lives here because the shape was being invented twice: the vehicle form
 * wrote `{ x, y }` while the normalizer read `{ raw, liters }`, so a table
 * entered in the UI produced no usable reading at all — and, because nothing
 * validated it, a `NaN` fuel level rather than a missing one.
 */
const CalibrationPointSchema = z.object({
  /** What the sensor reports (ADC counts, or whatever the device sends). */
  raw: z.number().finite(),
  /** How many litres that reading means. */
  liters: z.number().finite().min(0),
});

export type CalibrationPoint = z.infer<typeof CalibrationPointSchema>;

/** Interpolation needs at least two distinct points to describe a line. */
export const CalibrationSchema = z.array(CalibrationPointSchema).min(2);

/**
 * Whether a calibration table can actually be interpolated.
 *
 * Length alone is not enough: two points at the same raw value describe a
 * vertical line, and a table of the wrong shape parses as an array of objects
 * with no `raw` at all.
 *
 * Hand-rolled rather than `CalibrationSchema.safeParse` because the normalizer
 * calls this once per telemetry message; use the schema at request boundaries,
 * where the cost is paid once.
 */
export function isUsableCalibration(value: unknown): value is CalibrationPoint[] {
  if (!Array.isArray(value) || value.length < 2) return false;

  const rawValues = new Set<number>();
  for (const point of value) {
    if (!point || typeof point !== 'object') return false;
    const { raw, liters } = point as { raw?: unknown; liters?: unknown };
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return false;
    if (typeof liters !== 'number' || !Number.isFinite(liters) || liters < 0) return false;
    rawValues.add(raw);
  }

  // Two points at the same raw value give interpolation nothing to span.
  return rawValues.size >= 2;
}
