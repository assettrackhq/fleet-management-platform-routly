import type { LogMaintenanceRecord } from '@/types';

/**
 * The pure half of the log-work form: reading what was typed, and getting the
 * queued photos onto a record.
 *
 * Kept apart from the screen because every one of these was a field bug: a
 * `decimal-pad` that types "12,50" in Spanish and saved `cost: null`, a date
 * typed as "6.10.2026" that threw `RangeError` out of a press handler, a UTC
 * slice that showed yesterday to anyone east of Greenwich after midnight, and
 * a failed photo that left the form in create mode so Save logged the work
 * twice.
 */

export const UNPLANNED = '__unplanned__';

/** What the form holds: every field as typed, nothing parsed yet. */
export interface LogWorkValues {
  name: string;
  planId: string;
  date: string;
  odometer: string;
  hours: string;
  cost: string;
  currency: string;
  vendor: string;
  notes: string;
}

type NumberField = 'odometer' | 'hours' | 'cost';

export type RecordBody = Omit<LogMaintenanceRecord, 'vehicleId'>;

export type BuildResult =
  | { ok: true; body: RecordBody }
  | { ok: false; error: 'invalidName' | 'invalidDate' }
  | { ok: false; error: 'invalidNumber'; field: NumberField };

const pad = (value: number) => String(value).padStart(2, '0');

/** `YYYY-MM-DD` of the reader's own calendar day, not UTC's. */
export function localDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A stored timestamp as the local day it fell on; today when absent or unreadable. */
export function dateInputFrom(iso: string | undefined, now: Date = new Date()): string {
  const date = iso ? new Date(iso) : now;
  return localDateInput(Number.isNaN(date.getTime()) ? now : date);
}

/**
 * `YYYY-MM-DD` (single-digit month and day allowed) as local noon, or null.
 * Noon so that no offset can push it into a neighbouring day; the round trip
 * through `Date` rejects 2026-02-30 rather than rolling it into March.
 */
export function parseDateInput(raw: string): Date | null {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

/**
 * A typed amount: empty is null, a comma is a decimal point, anything else
 * that is not a plain non-negative number is `undefined` — invalid, so the
 * caller can say so instead of saving nothing.
 */
export function parseDecimal(raw: string): number | null | undefined {
  const normalised = raw.trim().replace(/[\s ]/g, '').replace(',', '.');
  if (!normalised) return null;
  if (!/^(\d+\.?\d*|\.\d+)$/.test(normalised)) return undefined;
  return Number(normalised);
}

/**
 * The record body, or the first thing wrong with the form. Editing a record
 * without touching its date keeps the original timestamp rather than moving
 * it to noon.
 */
export function buildRecordBody(values: LogWorkValues, originalPerformedAt?: string): BuildResult {
  const name = values.name.trim();
  if (!name) return { ok: false, error: 'invalidName' };

  const date = parseDateInput(values.date);
  if (!date) return { ok: false, error: 'invalidDate' };
  const keepOriginal =
    !!originalPerformedAt && dateInputFrom(originalPerformedAt) === localDateInput(date);
  const performedAt = keepOriginal ? (originalPerformedAt as string) : date.toISOString();

  const numbers: Record<NumberField, number | null> = { odometer: null, hours: null, cost: null };
  for (const field of ['odometer', 'hours', 'cost'] as const) {
    const parsed = parseDecimal(values[field]);
    if (parsed === undefined) return { ok: false, error: 'invalidNumber', field };
    numbers[field] = parsed;
  }

  const optional = (raw: string) => raw.trim() || null;
  return {
    ok: true,
    body: {
      name,
      performedAt,
      planId: values.planId === UNPLANNED ? null : values.planId,
      odometerKm: numbers.odometer,
      engineHours: numbers.hours,
      cost: numbers.cost,
      currency: values.currency.trim() ? values.currency.trim().toUpperCase() : undefined,
      vendor: optional(values.vendor),
      location: undefined,
      notes: optional(values.notes),
    },
  };
}

/**
 * Uploads the queue in order, reporting each photo as it lands so the caller
 * can drop it. Stops at the first failure and rethrows: what is left is
 * exactly what a retry still has to send, and nothing is sent twice.
 */
export async function drainQueue(
  queue: readonly string[],
  upload: (uri: string) => Promise<unknown>,
  onUploaded: (uri: string) => void
): Promise<void> {
  for (const uri of queue) {
    await upload(uri);
    onUploaded(uri);
  }
}
