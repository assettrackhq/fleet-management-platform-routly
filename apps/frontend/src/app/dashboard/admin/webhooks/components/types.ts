import { z } from 'zod';

/** Form schema for create/edit. Headers + event filters are managed separately. */
export const webhookFormSchema = z.object({
  url: z
    .string()
    .min(1, 'validation.required')
    .url('validation.invalidUrl')
    .refine((u) => /^https?:\/\//i.test(u), 'validation.httpUrl'),
  isEnabled: z.boolean(),
});

export type WebhookFormData = z.infer<typeof webhookFormSchema>;

export interface HeaderPair {
  /**
   * Identity of the row, not of the header. The name is what the person is
   * typing, so it is empty on a new row and changes on every keystroke —
   * keying the list by it, or by position, made React hand a row's input to
   * its neighbour when one above it was removed, and the cursor jumped.
   */
  id: string;
  key: string;
  value: string;
}

export function newHeaderPair(): HeaderPair {
  return { id: crypto.randomUUID(), key: '', value: '' };
}

/** Convert a headers record into ordered key/value pairs for editing. */
export function headersToPairs(headers: Record<string, string>): HeaderPair[] {
  return Object.entries(headers).map(([key, value]) => ({
    id: crypto.randomUUID(),
    key,
    value,
  }));
}

/** Collapse key/value pairs back into a headers record (drops empty keys). */
export function pairsToHeaders(pairs: HeaderPair[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { key, value } of pairs) {
    const trimmed = key.trim();
    if (trimmed) out[trimmed] = value;
  }
  return out;
}
