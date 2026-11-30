import { z } from 'zod';
import { toDateInputValue } from '@/lib/dates';

/**
 * What the journal modal validates before anything is sent.
 *
 * Inputs hand over strings, so numbers are coerced — an emptied field reads as
 * "not set", not as zero. Messages are translation keys, not sentences: the
 * screen renders them through `t`, the way every other form in the app does.
 */

const emptyToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

const optionalNonNegative = z.preprocess(
  emptyToNull,
  z.coerce
    .number({ message: 'validation.number' })
    .min(0, { message: 'validation.notNegative' })
    .nullable()
    .default(null)
);

const recordItemSchema = z.object({
  kind: z.enum(['PART', 'LABOUR']),
  description: z.string().min(1, { message: 'validation.required' }).max(500),
  partNumber: z.string().max(100).nullish(),
  quantity: z.preprocess(
    emptyToNull,
    z.coerce.number({ message: 'validation.number' }).positive({ message: 'validation.number' })
  ),
  unitPrice: z.preprocess(
    emptyToNull,
    z.coerce.number({ message: 'validation.number' }).min(0, { message: 'validation.notNegative' })
  ),
});

export type RecordItemForm = z.infer<typeof recordItemSchema>;

export const recordFormSchema = z.object({
  vehicleId: z.string().min(1, { message: 'validation.required' }),
  planId: z.string().nullable().default(null),
  name: z.string().min(1, { message: 'validation.required' }).max(120),
  performedAt: z
    .string()
    .min(1, { message: 'validation.required' })
    .refine((day) => !Number.isNaN(new Date(`${day}T12:00:00`).getTime()), {
      message: 'validation.number',
    })
    // Calendar days, not timestamps: work logged today is today in any
    // timezone, and tomorrow is tomorrow.
    .refine((day) => day <= toDateInputValue(new Date()), {
      message: 'maintenance.dateNotFuture',
    }),
  odometerKm: optionalNonNegative,
  engineHours: optionalNonNegative,
  vendor: z.string().max(200).nullish(),
  location: z.string().max(300).nullish(),
  /** Empty leaves the choice to the backend: the organisation's own currency. */
  currency: z.preprocess(
    emptyToNull,
    z
      .string()
      .regex(/^[A-Z]{3}$/, { message: 'maintenance.currencyInvalid' })
      .nullable()
      .default(null)
  ),
  notes: z.string().max(2000).nullish(),
  /** Editable only when there are no rows — the rows own the sum then. */
  manualCost: optionalNonNegative,
  items: z.array(recordItemSchema).max(50).default([]),
});

export type RecordForm = z.infer<typeof recordFormSchema>;

/**
 * The record total: the positions when there are any, otherwise the hand
 * total. Minor units throughout, so 0.1 + 0.2 never becomes 0.30000000000000004
 * in somebody's ledger — the same arithmetic the backend keeps.
 */
export function itemsTotal(items: Pick<RecordItemForm, 'quantity' | 'unitPrice'>[]): number | null {
  if (items.length === 0) return null;
  const cents = items.reduce((sum, item) => {
    const quantityCents = Math.round(Number(item.quantity) * 100);
    const priceCents = Math.round(Number(item.unitPrice) * 100);
    return sum + Math.round((quantityCents * priceCents) / 100);
  }, 0);
  return Math.round(cents) / 100;
}

/** Parse the form the way the modal keeps it; null means "fix the fields". */
export function parseRecordForm(value: unknown): RecordForm | null {
  const result = recordFormSchema.safeParse(value);
  return result.success ? result.data : null;
}
