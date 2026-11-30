// The demo backend the client fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { SYSTEM_EVENT_TYPE_SLUGS } from '@routly/shared';
import { describe, expect, it, vi } from 'vitest';

// Node's Request refuses the relative `/api/...` URL a browser resolves
// against the page; same patch as records.test.ts.
vi.hoisted(() => {
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(
        typeof input === 'string' && input.startsWith('/')
          ? new URL(input, 'http://localhost')
          : input,
        init
      );
    }
  } as typeof Request;
});

import { enAlertNames } from '@/i18n/locales/en/alertNames';
import { ruAlertNames } from '@/i18n/locales/ru/alertNames';
import { getAlertSettings } from '@/lib/api/analysisProfiles';
import { isKnownAlert, KNOWN_ALERTS } from './alertLabels';

/**
 * An alert is labelled by its event type's slug. The labels once spoke a
 * dash-cased vocabulary the seed never used (#290), so against the real API
 * every shipped alert fell back to its generic label.
 */
describe('alert labels', () => {
  it('names every seeded system event type in both locales', () => {
    for (const slug of SYSTEM_EVENT_TYPE_SLUGS) {
      expect(isKnownAlert(slug), slug).toBe(true);
      expect(enAlertNames[slug], `en: ${slug}`).toBeTruthy();
      expect(ruAlertNames[slug], `ru: ${slug}`).toBeTruthy();
    }
  });

  it('carries no label for a slug it does not list', () => {
    expect(Object.keys(enAlertNames).sort()).toEqual([...KNOWN_ALERTS].sort());
    expect(Object.keys(ruAlertNames).sort()).toEqual([...KNOWN_ALERTS].sort());
  });

  it('labels every alert the demo lists, bar its two custom states', async () => {
    const { alerts } = await getAlertSettings();
    // Configured by the demo fleet as an operator would a type of their own,
    // so they take the name from the API like any installation's custom type.
    const custom = new Set(['door-open', 'panic-button']);
    const unlabelled = alerts.map((a) => a.slug).filter((s) => !custom.has(s) && !isKnownAlert(s));
    expect(unlabelled).toEqual([]);
  });
});
