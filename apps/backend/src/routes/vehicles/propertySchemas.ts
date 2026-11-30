import {
  CustomFieldValuesSchema,
  FuelTypes,
  VehicleProfileFields,
  VehicleTypes,
} from '@routly/shared';
import { z } from 'zod';

/**
 * The unit properties #108 added to create and update: the profile, the notes
 * and icon, and the tracker's SIM and install date. Kept apart from
 * `schemas.ts` so the request body reads as the panel's sections. The
 * tracker's password is a device secret (#109), written through /v1/devices.
 */
export const vehiclePropertyFields = {
  ...VehicleProfileFields,
  customFields: CustomFieldValuesSchema.optional(),
  vehicleType: z
    .enum(VehicleTypes)
    .optional()
    .nullable()
    .describe('What kind of vehicle this is. Independent of assetClass. Null clears it.'),
  fuelType: z
    .enum(FuelTypes)
    .optional()
    .nullable()
    .describe('What a powered unit runs on. Null clears it.'),
  payloadKg: z
    .number()
    .min(0)
    .max(1_000_000)
    .optional()
    .nullable()
    .describe('Payload capacity in kilograms.'),
  initialEngineHours: z
    .number()
    .min(0)
    .optional()
    .nullable()
    .describe('Engine hours at the time the vehicle was added.'),
  registrationExpiry: z.coerce
    .date()
    .optional()
    .nullable()
    .describe('When the registration document expires. Null clears it.'),
  icon: z
    .string()
    .max(40)
    .optional()
    .nullable()
    .describe('Icon key the map and lists draw the unit with. Null uses the default.'),
  notes: z
    .string()
    .max(2000)
    .optional()
    .nullable()
    .describe('Free-text notes, up to 2000 characters.'),
  isActive: z
    .boolean()
    .optional()
    .describe('false deactivates the vehicle: hidden from active fleet views, history kept.'),
  simPhone: z.string().max(30).optional().nullable().describe("The tracker's SIM phone number."),
  deviceInstalledAt: z.coerce
    .date()
    .optional()
    .nullable()
    .describe('When the tracker was installed in the vehicle.'),
};
