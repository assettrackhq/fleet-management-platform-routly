import { describe, expect, it } from 'vitest';
import { parseCalculatorBundle } from '@/lib/calculatorJson';

/**
 * The JSON tab back into the composer. An untyped draft reached `setDraft`
 * straight from `JSON.parse`, so pasting `42` compiled and crashed the
 * composer when it read `.name` off a number.
 */
describe('parseCalculatorBundle', () => {
  it('accepts a calculator bundle', () => {
    const bundle = {
      idling: {
        slug: 'idling',
        name: 'Idling',
        severity: 'MEDIUM',
        isEnabled: true,
        partitionBy: null,
        selectors: [],
        behavior: {
          minActiveS: 60,
          maxActiveS: null,
          maxInactiveS: 300,
          minDurationS: 300,
          maxDurationS: null,
          minDistanceKm: null,
        },
        counters: [],
        notifications: { onStart: null, onEnd: null },
      },
    };

    const parsed = parseCalculatorBundle(JSON.stringify(bundle));

    expect(parsed).toEqual({ ok: true, bundle });
  });

  it('refuses text that is not JSON', () => {
    expect(parseCalculatorBundle('{oops')).toEqual({ ok: false, error: 'That is not valid JSON' });
    expect(parseCalculatorBundle('')).toEqual({ ok: false, error: 'That is not valid JSON' });
  });

  it('refuses JSON that is not a bundle', () => {
    for (const text of ['42', '"idling"', '[1, 2]', 'null']) {
      expect(parseCalculatorBundle(text)).toEqual({
        ok: false,
        error: 'That is not a calculator bundle',
      });
    }
  });
});
