import type { z } from 'zod';
import type { vehiclePropertyFields } from '../propertySchemas.js';

type PropertyInput = Partial<{
  [K in keyof typeof vehiclePropertyFields]: z.infer<(typeof vehiclePropertyFields)[K]>;
}>;

const COLUMNS = [
  'vehicleType',
  'fuelType',
  'payloadKg',
  'ownershipStatus',
  'emissionStandard',
  'grossWeightKg',
  'lengthMm',
  'widthMm',
  'heightMm',
  'initialEngineHours',
  'registrationExpiry',
  'icon',
  'notes',
  'simPhone',
  'deviceInstalledAt',
] as const;

/**
 * The #108 property columns a request sent, ready for a Prisma create or
 * update: absent keys stay absent, null clears.
 */
export function propertyData(data: PropertyInput) {
  const out: { [K in (typeof COLUMNS)[number]]?: PropertyInput[K] } = {};
  for (const key of COLUMNS) {
    if (data[key] !== undefined) (out as Record<string, unknown>)[key] = data[key];
  }
  return {
    ...out,
    ...(data.isActive !== undefined ? { archivedAt: data.isActive ? null : new Date() } : {}),
  };
}
