import { http } from 'msw';
import { fixtureUuid } from './fixtureUuid';
import { DEMO_FUEL_DEFAULTS, demoProfileOverrides } from './operations';
import { layersOf } from './profileLayers';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let recalculation: Record<string, unknown> | null = null;

/**
 * The fuel module in the demo: the fleet's defaults and every group's and
 * unit's own layer on the analysis-profile list, and a recalculation that
 * finishes at once — the demo has no stored telemetry to replay, so it reports
 * nothing changed. Writes and the explained layers are profileInheritance's
 * and the generic analysis-profile handlers', which this is registered ahead of.
 */
export const fuelModuleHandlers = [
  http.get('*/v1/analysis-profiles', ({ request }) => {
    if (new URL(request.url).searchParams.get('kind') !== 'fuel') return undefined;
    return json({
      kind: 'fuel',
      defaults: DEMO_FUEL_DEFAULTS,
      effective: { ...DEMO_FUEL_DEFAULTS, ...demoProfileOverrides.fuel },
      profiles: (['GROUP', 'VEHICLE'] as const).flatMap((scope) =>
        [...layersOf('fuel', scope)].map(([id, config]) => ({
          id: fixtureUuid(`demo-fuel-${scope}-${id}`),
          kind: 'FUEL',
          scope,
          organizationId: null,
          groupId: scope === 'GROUP' ? id : null,
          vehicleId: scope === 'VEHICLE' ? id : null,
          name: null,
          config,
          version: 1,
          isActive: true,
        }))
      ),
    });
  }),

  http.post('*/v1/fuel/recalculations', async ({ request }) => {
    const body = (await request.json()) as { vehicleId: string; from: string; to: string };
    const now = new Date().toISOString();
    recalculation = {
      jobId: `demo-${Date.now()}`,
      vehicleId: body.vehicleId,
      from: body.from,
      to: body.to,
      state: 'done',
      chunksDone: 1,
      chunksTotal: 1,
      eventsAdded: 0,
      eventsRemoved: 0,
      startedAt: now,
      finishedAt: now,
    };
    return json(recalculation, 202);
  }),

  http.get('*/v1/fuel/recalculations/current', () => json({ status: recalculation })),
];
