import type { CalculatorsProfile } from './types';

export type CalculatorBundleParse =
  | { ok: true; bundle: CalculatorsProfile }
  | { ok: false; error: string };

/**
 * The JSON tab back into the composer.
 *
 * `JSON.parse` alone accepts anything — a number, an array, a quoted string —
 * and the composer would then read `.name` off it. The bundle is a record of
 * calculators, so anything else is refused with the reason on screen.
 */
export function parseCalculatorBundle(text: string): CalculatorBundleParse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, error: 'That is not valid JSON' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'That is not a calculator bundle' };
  }
  return { ok: true, bundle: parsed as CalculatorsProfile };
}
