import type { PrismaClient } from '@prisma/client';
import { ancestry, KIND_TO_DB, toLayer } from './AnalysisProfileService.js';
import type { AnalysisProfileKind } from './defaults.js';
import { effectiveFuelProfile, type FuelProfile } from './fuelProfile.js';
import { type AnalysisScope, type ProfileLayer, resolveProfile } from './resolve.js';
import { effectiveTripProfile, type TripProfile } from './tripProfile.js';

/**
 * Where each value of a profile comes from, for one organisation, group or
 * unit (#115): the effective value and the rung of the ladder that set it, so
 * a settings form can say "10 min, from the organisation" beside each field
 * rather than leave the operator to merge the rows in their head.
 */

export type InheritanceTarget =
  | { scope: 'ORGANIZATION'; organizationId: string }
  | { scope: 'GROUP'; organizationId: string; groupId: string }
  | { scope: 'VEHICLE'; organizationId: string; vehicleId: string };

interface FieldSource {
  scope: AnalysisScope;
  /** The group that set it, when that was a group — the target's own or an ancestor. */
  groupId?: string;
  groupName?: string;
}

export interface ProfileInheritance {
  /** What runs at the target, its own layer included. */
  config: Record<string, unknown>;
  /** What the target would get with no layer of its own: what a reset returns it to. */
  inherited: Record<string, unknown>;
  /** By top-level key; a key no layer sets comes from the system. */
  sources: Record<string, FieldSource>;
  inheritedSources: Record<string, FieldSource>;
  /** The target's own stored layer, if it has one. */
  own: { id: string; config: Record<string, unknown>; version: number } | null;
}

interface NamedLayer extends ProfileLayer {
  groupId?: string;
  groupName?: string;
}

/** What a unit's calculation really runs on: an unpowered unit has no engine to read. */
function effective(
  kind: AnalysisProfileKind,
  config: Record<string, unknown>,
  assetClass: string | null
): Record<string, unknown> {
  if (kind === 'fuel') {
    return effectiveFuelProfile(config as unknown as FuelProfile, assetClass) as unknown as Record<
      string,
      unknown
    >;
  }
  if (kind === 'trip') {
    return effectiveTripProfile(config as unknown as TripProfile, assetClass) as unknown as Record<
      string,
      unknown
    >;
  }
  return config;
}

function sourcesOf(config: Record<string, unknown>, layers: NamedLayer[]) {
  const sources: Record<string, FieldSource> = {};
  for (const key of Object.keys(config)) sources[key] = { scope: 'SYSTEM' };
  // Farthest first, as the resolver applies them, so the nearest setter wins.
  const ordered = [...layers].sort((a, b) => {
    const rank = ['SYSTEM', 'ORGANIZATION', 'GROUP', 'VEHICLE'];
    const byScope = rank.indexOf(a.scope) - rank.indexOf(b.scope);
    return byScope !== 0 ? byScope : (b.depth ?? 0) - (a.depth ?? 0);
  });
  for (const layer of ordered) {
    for (const key of Object.keys(layer.config)) {
      if (layer.config[key] === undefined) continue;
      sources[key] = {
        scope: layer.scope,
        ...(layer.groupId ? { groupId: layer.groupId, groupName: layer.groupName } : {}),
      };
    }
  }
  return sources;
}

export async function explainProfile(
  prisma: PrismaClient,
  kind: AnalysisProfileKind,
  target: InheritanceTarget
): Promise<ProfileInheritance> {
  const { organizationId } = target;
  let groupId: string | null = null;
  let assetClass: string | null = null;
  if (target.scope === 'GROUP') groupId = target.groupId;
  if (target.scope === 'VEHICLE') {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: target.vehicleId },
      select: { groupId: true, assetClass: true },
    });
    groupId = vehicle?.groupId ?? null;
    assetClass = vehicle?.assetClass ?? null;
  }

  const [groups, rows] = await Promise.all([
    prisma.group.findMany({
      where: { organizationId },
      select: { id: true, name: true, parentId: true },
    }),
    prisma.analysisProfile.findMany({
      where: { kind: KIND_TO_DB[kind], isActive: true },
      select: {
        id: true,
        scope: true,
        organizationId: true,
        groupId: true,
        vehicleId: true,
        config: true,
        version: true,
      },
    }),
  ]);
  const chain = ancestry(groupId, new Map(groups.map((g) => [g.id, g.parentId])));
  const nameOf = new Map(groups.map((g) => [g.id, g.name]));

  const layers: NamedLayer[] = [];
  let own: ProfileInheritance['own'] = null;
  for (const row of rows) {
    const isOwn =
      (target.scope === 'ORGANIZATION' &&
        row.scope === 'ORGANIZATION' &&
        row.organizationId === organizationId) ||
      (target.scope === 'GROUP' && row.scope === 'GROUP' && row.groupId === target.groupId) ||
      (target.scope === 'VEHICLE' && row.scope === 'VEHICLE' && row.vehicleId === target.vehicleId);
    if (isOwn) {
      own = {
        id: row.id,
        config: (row.config ?? {}) as Record<string, unknown>,
        version: row.version,
      };
      continue;
    }
    if (row.scope === 'SYSTEM') layers.push(toLayer(row, 'SYSTEM'));
    if (row.scope === 'ORGANIZATION' && row.organizationId === organizationId) {
      layers.push(toLayer(row, 'ORGANIZATION'));
    }
    const depth = row.scope === 'GROUP' && row.groupId ? chain.indexOf(row.groupId) : -1;
    // The target group's own layer is `own`; its ancestors are inherited.
    if (depth >= 0) {
      layers.push({
        ...toLayer(row, 'GROUP'),
        depth,
        groupId: row.groupId!,
        groupName: nameOf.get(row.groupId!),
      });
    }
  }

  const ownLayer: NamedLayer[] = own
    ? [
        {
          scope: target.scope,
          config: own.config,
          depth: -1,
          id: own.id,
          ...(target.scope === 'GROUP'
            ? { groupId: target.groupId, groupName: nameOf.get(target.groupId) }
            : {}),
        },
      ]
    : [];
  const resolvedInherited = resolveProfile(kind, layers);
  const resolved = resolveProfile(kind, [...layers, ...ownLayer]);
  const inherited = resolvedInherited.config as unknown as Record<string, unknown>;
  const config = resolved.config as unknown as Record<string, unknown>;
  return {
    config: effective(kind, config, assetClass),
    inherited: effective(kind, inherited, assetClass),
    sources: sourcesOf(config, [...layers, ...ownLayer]),
    inheritedSources: sourcesOf(inherited, layers),
    own,
  };
}
