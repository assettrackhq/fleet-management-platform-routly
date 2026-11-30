import { http } from 'msw';
import { groups, vehicles } from './data/fleet';
import { fixtureUuid } from './fixtureUuid';
import {
  DEMO_FUEL_DEFAULTS,
  DEMO_SCORING_DEFAULTS,
  DEMO_TRIP_DEFAULTS,
  demoProfileOverrides,
} from './operations';
import { LAYERED_KINDS, layersOf } from './profileLayers';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

type Layer = Record<string, unknown>;
type Scope = 'ORGANIZATION' | 'GROUP' | 'VEHICLE';

let recalculation: Record<string, unknown> | null = null;

const DEFAULTS: Record<string, Layer> = {
  trip: DEMO_TRIP_DEFAULTS,
  fuel: DEMO_FUEL_DEFAULTS,
  scoring: DEMO_SCORING_DEFAULTS,
};
const fleetLayer = (kind: string) => demoProfileOverrides[kind] ?? {};

/**
 * A trailer has no engine, as the backend says: its trips never ride on
 * ignition, and it has no fuel to calculate.
 */
function effective(kind: string, config: Layer, unpowered: boolean): Layer {
  if (!unpowered) return config;
  if (kind === 'fuel') return { ...config, enabled: false };
  if (!Array.isArray(config.detection)) return config;
  const detection = (config.detection as string[]).filter((s) => s !== 'ignition');
  return { ...config, detection: detection.length ? detection : ['speed'], ignitionSensor: null };
}

/** Trip and fuel are layered per group and unit in the demo; another kind explains the fleet's layer. */
function explain(kind: string, scope: Scope, id: string | null) {
  const vehicle = scope === 'VEHICLE' ? vehicles.find((v) => v.id === id) : undefined;
  const groupId = scope === 'GROUP' ? id : (vehicle?.groupId ?? null);
  const group = groups.find((g) => g.id === groupId);
  const above: { layer: Layer; source: Record<string, unknown> }[] = [
    { layer: fleetLayer(kind), source: { scope: 'ORGANIZATION' } },
  ];
  const layered = LAYERED_KINDS.has(kind);
  if (layered && scope === 'VEHICLE' && group) {
    above.push({
      layer: layersOf(kind, 'GROUP').get(group.id) ?? {},
      source: { scope: 'GROUP', groupId: group.id, groupName: group.name },
    });
  }
  const own =
    scope === 'ORGANIZATION'
      ? fleetLayer(kind)
      : layered
        ? layersOf(kind, scope).get(id ?? '')
        : undefined;

  const inheritedSources: Record<string, unknown> = {};
  let inherited: Layer = { ...(DEFAULTS[kind] ?? {}) };
  for (const key of Object.keys(inherited)) inheritedSources[key] = { scope: 'SYSTEM' };
  for (const { layer, source } of scope === 'ORGANIZATION' ? [] : above) {
    inherited = { ...inherited, ...layer };
    for (const key of Object.keys(layer)) inheritedSources[key] = source;
  }
  const config = { ...inherited, ...(own ?? {}) };
  const sources = { ...inheritedSources };
  for (const key of Object.keys(own ?? {})) sources[key] = { scope };
  const unpowered = vehicle?.assetClass === 'UNPOWERED';
  const hasOwn = own && Object.keys(own).length > 0;
  return {
    kind,
    scope,
    config: effective(kind, config, unpowered),
    inherited: effective(kind, inherited, unpowered),
    sources,
    inheritedSources,
    own: hasOwn
      ? { id: fixtureUuid(`demo-${kind}-${scope}-${id ?? 'org'}`), config: own, version: 1 }
      : null,
  };
}

/**
 * Profile inheritance in the demo (#115, #196): the fleet's, each group's and
 * each unit's trip and fuel layer, explained per field, and a trip
 * recalculation that finishes at once — the demo has no stored telemetry to
 * replay. Registered ahead of the generic analysis-profile handlers.
 */
export const profileInheritanceHandlers = [
  http.get('*/v1/analysis-profiles/inheritance', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const kind = params.get('kind') ?? 'trip';
    const groupId = params.get('groupId');
    const vehicleId = params.get('vehicleId');
    if (vehicleId) return json(explain(kind, 'VEHICLE', vehicleId));
    if (groupId) return json(explain(kind, 'GROUP', groupId));
    return json(explain(kind, 'ORGANIZATION', null));
  }),

  http.put('*/v1/analysis-profiles', async ({ request }) => {
    const body = (await request.clone().json()) as {
      kind: string;
      scope: Scope;
      groupId?: string;
      vehicleId?: string;
      config: Layer;
    };
    if (!LAYERED_KINDS.has(body.kind) || body.scope === 'ORGANIZATION') return undefined;
    const target = body.scope === 'GROUP' ? body.groupId : body.vehicleId;
    if (target) layersOf(body.kind, body.scope).set(target, body.config);
    return json({
      id: fixtureUuid(`demo-${body.kind}-${body.scope}-${target}`),
      kind: body.kind.toUpperCase(),
      config: body.config,
      version: 1,
    });
  }),

  http.delete('*/v1/analysis-profiles/:id', ({ params }) => {
    const match = /^demo-([a-z]+)-(ORGANIZATION|GROUP|VEHICLE)-(.+)$/.exec(String(params.id));
    if (!match) return undefined;
    const [, kind, scope, target] = match;
    if (scope === 'ORGANIZATION') demoProfileOverrides[kind] = {};
    if (scope === 'GROUP' || scope === 'VEHICLE') layersOf(kind, scope).delete(target);
    return json({ deleted: true });
  }),

  http.post('*/v1/trips/recalculations', async ({ request }) => {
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

  http.get('*/v1/trips/recalculations/current', () => json({ status: recalculation })),
];
