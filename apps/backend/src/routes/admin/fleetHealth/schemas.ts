import { z } from 'zod';

export const claimSchema = z.object({
  ident: z.string().min(1).max(64).describe('Device identifier (IMEI) seen in telemetry.'),
  /** Optional: skip the generated placeholders when the real details are known. */
  name: z.string().min(1).max(255).optional().describe('Vehicle name. A placeholder when omitted.'),
  plateNumber: z
    .string()
    .min(1)
    .max(32)
    .optional()
    .describe('Plate number. A placeholder when omitted.'),
});

export const querySchema = z.object({
  /** How far back to look for a device to count as reporting. */
  days: z.coerce
    .number()
    .int()
    .min(1)
    .max(90)
    .default(7)
    .describe('Look-back window in days, 1-90, for a device to count as reporting. Defaults to 7.'),
});
