import { z } from 'zod';

export const OwnershipStatuses = ['OWNED', 'FINANCE_LEASE', 'OPERATING_LEASE'] as const;
export type OwnershipStatus = (typeof OwnershipStatuses)[number];

/** String vocabulary: adding a standard never requires a database migration. */
export const EmissionStandards = [
  'Euro 1',
  'Euro 2',
  'Euro 3',
  'Euro 4',
  'Euro 5a',
  'Euro 5b',
  'Euro 6b',
  'Euro 6c',
  'Euro 6d-Temp',
  'Euro 6d',
  'Euro 6e',
  'Euro 7',
  'Tier 0',
  'Tier 1',
  'Tier 2',
  'Tier 3',
  'Tier 4',
  'LEV',
  'ZEV',
] as const;

/** Physical bounds include heavy machinery and oversized transport. */
export const VehicleProfileFields = {
  ownershipStatus: z.enum(OwnershipStatuses).nullable().optional(),
  emissionStandard: z.enum(EmissionStandards).nullable().optional(),
  grossWeightKg: z.number().int().positive().max(1_000_000).nullable().optional(),
  lengthMm: z.number().int().positive().max(100_000).nullable().optional(),
  widthMm: z.number().int().positive().max(20_000).nullable().optional(),
  heightMm: z.number().int().positive().max(20_000).nullable().optional(),
};
