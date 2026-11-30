import { http } from 'msw';
import { fixtureUuid } from './fixtureUuid';
import {
  DEMO_CALCULATOR_DEFAULTS,
  DEMO_SCORING_DEFAULTS,
  DEMO_TRIP_DEFAULTS,
  demoProfileOverrides,
  eventTypes,
} from './operations';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/**
 * The analysis settings, as the demo has them.
 *
 * Overrides are kept in module state rather than returned as constants so a
 * visitor who changes a threshold sees it hold for the rest of their visit. The
 * demo is the product's shop window, and a setting that snaps back the moment
 * you save it reads as broken rather than as mocked.
 */
export const analysisProfileHandlers = [
  http.get('*/v1/analysis-profiles', ({ request }) => {
    const kind = new URL(request.url).searchParams.get('kind') ?? 'trip';
    const overrides = demoProfileOverrides[kind] ?? {};
    if (kind === 'calculators') {
      // A calculator override is a partial document: merge it per calculator,
      // the way the backend's layers resolve, so a tier edit keeps the name.
      const effective = Object.fromEntries(
        Object.entries(DEMO_CALCULATOR_DEFAULTS).map(([slug, doc]) => [
          slug,
          { ...doc, ...((overrides[slug] as Record<string, unknown> | undefined) ?? {}) },
        ])
      );
      return json({ kind, defaults: DEMO_CALCULATOR_DEFAULTS, effective, profiles: [] });
    }
    const defaults = kind === 'scoring' ? DEMO_SCORING_DEFAULTS : DEMO_TRIP_DEFAULTS;
    return json({ kind, defaults, effective: { ...defaults, ...overrides }, profiles: [] });
  }),

  http.put('*/v1/analysis-profiles', async ({ request }) => {
    const body = (await request.json()) as { kind: string; config: Record<string, unknown> };
    demoProfileOverrides[body.kind] = body.config ?? {};
    return json({
      id: fixtureUuid('demo-profile'),
      kind: body.kind,
      config: body.config,
      version: 1,
    });
  }),

  // Answers JSON like the real route; the generic DELETE's 204 failed `request()`.
  http.delete('*/v1/analysis-profiles/:id', () => json({ deleted: true })),

  http.get('*/v1/alert-settings', () =>
    json({
      alerts: eventTypes.map((eventType) => {
        const override = (demoProfileOverrides.alerts?.[eventType.slug] ?? undefined) as
          | { triggerConfig?: Record<string, unknown>; isEnabled?: boolean }
          | undefined;
        return {
          slug: eventType.slug,
          name: eventType.name,
          description: eventType.description,
          domain: eventType.domain,
          triggerType: eventType.triggerType,
          severity: eventType.severity,
          effective: {
            triggerConfig: { ...eventType.triggerConfig, ...(override?.triggerConfig ?? {}) },
            isEnabled: override?.isEnabled ?? true,
          },
          defaults: {
            triggerConfig: eventType.triggerConfig,
            isEnabled: true,
          },
          isCustomised: Boolean(override),
        };
      }),
    })
  ),
];
