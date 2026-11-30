import {
  AssetClasses,
  CustomFieldValuesSchema,
  EmissionStandards,
  FuelTypes,
  OwnershipStatuses,
  VehicleTypes,
} from '@routly/shared';
import { z } from 'zod';
import type { VehicleInput } from '@/lib/api';
import { emptyToNull, nameField, nullableString, optionalNumber } from '@/lib/validation';

// VIN validation: 17 chars, alphanumeric except I, O, Q
const vinSchema = z
  .string()
  .length(17, 'validation.vinLength')
  .regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'validation.vinFormat')
  .optional()
  .nullable()
  .or(emptyToNull);

const notNegative = { value: 0, message: 'validation.notNegative' };
const dateField = z.string().optional().nullable();
const optionalEnum = <const V extends readonly [string, ...string[]]>(values: V) =>
  z.enum(values).optional().nullable().or(emptyToNull);

/**
 * Every field the unit properties panel edits. Each section validates the
 * slice it shows (`pick`) and sends only that slice, so a save in one section
 * never rewrites another's fields.
 */
export const vehicleFormSchema = z.object({
  customFields: CustomFieldValuesSchema.optional(),
  // General
  name: nameField(),
  plateNumber: z.string().min(1, 'validation.required').max(20, 'validation.maxLength20'),
  assetClass: z.enum(AssetClasses),
  groupId: nullableString(),
  driverId: nullableString(),
  isActive: z.boolean(),
  icon: nullableString(40),
  notes: nullableString(2000),

  // Profile
  vehicleType: optionalEnum(VehicleTypes),
  fuelType: optionalEnum(FuelTypes),
  ownershipStatus: optionalEnum(OwnershipStatuses),
  emissionStandard: optionalEnum(EmissionStandards),
  grossWeightKg: optionalNumber({
    int: true,
    min: { value: 1, message: 'unitProps.validation.weight' },
    max: { value: 1_000_000, message: 'unitProps.validation.weight' },
  }),
  lengthMm: optionalNumber({
    int: true,
    min: { value: 1, message: 'unitProps.validation.length' },
    max: { value: 100_000, message: 'unitProps.validation.length' },
  }),
  widthMm: optionalNumber({
    int: true,
    min: { value: 1, message: 'unitProps.validation.dimension' },
    max: { value: 20_000, message: 'unitProps.validation.dimension' },
  }),
  heightMm: optionalNumber({
    int: true,
    min: { value: 1, message: 'unitProps.validation.dimension' },
    max: { value: 20_000, message: 'unitProps.validation.dimension' },
  }),
  brand: nullableString(50),
  model: nullableString(50),
  year: optionalNumber({
    int: true,
    min: { value: 1900, message: 'validation.yearRange' },
    max: { value: 2100, message: 'validation.yearRange' },
  }),
  color: nullableString(30),
  vin: vinSchema,
  fuelTankVolume: optionalNumber({
    min: notNegative,
    max: { value: 1000, message: 'validation.fuelTankMax' },
  }),
  payloadKg: optionalNumber({ min: notNegative }),
  speedLimit: optionalNumber({
    int: true,
    min: notNegative,
    max: { value: 300, message: 'validation.speedLimitMax' },
  }),
  initialMileage: optionalNumber({ min: notNegative }),
  initialEngineHours: optionalNumber({ min: notNegative }),
  insuranceExpiry: dateField,
  inspectionExpiry: dateField,
  registrationExpiry: dateField,
});

export type VehicleFormData = z.infer<typeof vehicleFormSchema>;

/** A number input's value for the form: empty is null, not NaN. */
export const numberOrNull = (value: unknown) =>
  value === '' || value === null || value === undefined ? null : Number(value);

const DATES = new Set(['insuranceExpiry', 'inspectionExpiry', 'registrationExpiry']);

/**
 * The PATCH body for the fields one section edits: '' becomes null, a date
 * input's day is sent as-is, and a speed limit of 0 means none.
 */
export function toVehiclePatch(values: Partial<VehicleFormData>): Partial<VehicleInput> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) continue;
    if (typeof value === 'boolean') out[key] = value;
    else if (DATES.has(key)) out[key] = value || null;
    // 0 is "no limit", as it was before: sent as 0 it becomes the eco
    // calculator's speeding threshold and every metre moved counts as speeding.
    else if (key === 'speedLimit') out[key] = value || null;
    else out[key] = value === '' ? null : value;
  }
  return out as Partial<VehicleInput>;
}

// Group form schema
export const groupFormSchema = z.object({
  name: nameField(),
  description: nullableString(500),
  parentId: nullableString(),
});

export type GroupFormData = z.infer<typeof groupFormSchema>;
