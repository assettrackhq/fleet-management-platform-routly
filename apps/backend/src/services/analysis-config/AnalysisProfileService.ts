import type { PrismaClient } from '@prisma/client';
import type { CacheHelper } from '../../plugins/redis/types.js';
import { vehicleFacts } from '../ingest/batchContext.js';
import type { AnalysisProfileKind } from './defaults.js';
import {
  type OrganizationProfiles,
  PROFILE_SELECT,
  PROFILES_TTL_SECONDS,
  profilesKey,
  type StoredProfile,
  SYSTEM_PROFILES_KEY,
} from './profileCache.js';
import { ancestry, index, toLayer } from './profileLayers.js';
import type { ProfileLayer, ResolvedProfile } from './resolve.js';
import { resolveProfile } from './resolve.js';

export { invalidateProfiles } from './profileCache.js';
export { ancestry, toLayer } from './profileLayers.js';

/** The database spells the kinds in upper case; the analysis code does not. */
/**
 * One table, exported, because there were two and they drifted: the routes had
 * their own copy without `calculators`, so saving a calculator override passed
 * validation and then handed Prisma `undefined` for the column.
 */
export const KIND_TO_DB = {
  trip: 'TRIP',
  scoring: 'SCORING',
  fuel: 'FUEL',
  alerts: 'ALERTS',
  calculators: 'CALCULATORS',
} as const;

/**
 * Reads the configured overrides and hands the analysis a resolved profile.
 *
 * Loading is batched because the ingest path processes many vehicles per tick,
 * and a per-vehicle round trip here would put the ladder in the hot path of
 * every message. This mirrors ConfigLoader, which learned the same thing about
 * the event configs.
 */
export class AnalysisProfileService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache?: CacheHelper
  ) {}

  async getProfile<K extends AnalysisProfileKind>(
    kind: K,
    vehicleId: string
  ): Promise<ResolvedProfile<K>> {
    const profiles = await this.getProfiles(kind, [vehicleId]);
    return profiles.get(vehicleId) ?? resolveProfile(kind, []);
  }

  /**
   * Resolve a profile for an organisation, with no vehicle in the picture.
   *
   * The settings page needs this: it edits what the fleet has decided, which is
   * the system default plus the organisation's own layer. Group and vehicle
   * layers are deliberately not applied — they belong to a narrower question
   * than "what has this fleet configured".
   */
  async getOrganizationProfile<K extends AnalysisProfileKind>(
    kind: K,
    organizationId: string
  ): Promise<ResolvedProfile<K>> {
    const rows = await this.prisma.analysisProfile.findMany({
      where: {
        kind: KIND_TO_DB[kind],
        isActive: true,
        OR: [{ scope: 'SYSTEM' }, { scope: 'ORGANIZATION', organizationId }],
      },
      select: { id: true, scope: true, config: true, version: true },
    });

    return resolveProfile(
      kind,
      rows.map((row) => toLayer(row, row.scope === 'SYSTEM' ? 'SYSTEM' : 'ORGANIZATION'))
    );
  }

  /**
   * Resolve one profile kind for many vehicles.
   *
   * No query at all once an organisation's profiles are cached: placement comes
   * from the batch (see `vehicleFacts`), and the organisation's overrides and
   * group tree from `profiles:{organisationId}`, beside the system layer. A
   * profile write calls `invalidateProfiles`.
   */
  async getProfiles<K extends AnalysisProfileKind>(
    kind: K,
    vehicleIds: string[]
  ): Promise<Map<string, ResolvedProfile<K>>> {
    const result = new Map<string, ResolvedProfile<K>>();
    if (vehicleIds.length === 0) return result;

    const facts = await vehicleFacts(this.prisma, vehicleIds);
    const organizationIds = [...new Set([...facts.values()].map((v) => v.organizationId))];
    const [system, loaded] = await Promise.all([
      this.remembered(SYSTEM_PROFILES_KEY, () => this.loadSystem()),
      Promise.all(
        organizationIds.map(
          async (id) =>
            [id, await this.remembered(profilesKey(id), () => this.loadOrganization(id))] as const
        )
      ),
    ]);
    const organizations = new Map(loaded);

    for (const vehicleId of vehicleIds) {
      const fact = facts.get(vehicleId);
      const owned = fact ? organizations.get(fact.organizationId) : undefined;
      const rows = (owned?.rows ?? []).filter((r) => r.kind === KIND_TO_DB[kind]);
      const layers: ProfileLayer[] = system
        .filter((r) => r.kind === KIND_TO_DB[kind])
        .map((r) => toLayer(r, 'SYSTEM'));

      if (fact && owned) {
        const org = index(rows, 'ORGANIZATION', (r) => r.organizationId).get(fact.organizationId);
        if (org) layers.push(toLayer(org, 'ORGANIZATION'));

        const parentOf = new Map(owned.groups.map((g) => [g.id, g.parentId]));
        const byGroup = index(rows, 'GROUP', (r) => r.groupId);
        ancestry(fact.groupId, parentOf).forEach((groupId, depth) => {
          const group = byGroup.get(groupId);
          if (group) layers.push({ ...toLayer(group, 'GROUP'), depth });
        });
      }

      const vehicle = index(rows, 'VEHICLE', (r) => r.vehicleId).get(vehicleId);
      if (vehicle) layers.push(toLayer(vehicle, 'VEHICLE'));

      result.set(vehicleId, resolveProfile(kind, layers));
    }

    return result;
  }

  private remembered<T>(key: string, load: () => Promise<T>): Promise<T> {
    return this.cache ? this.cache.getOrSet(key, load, PROFILES_TTL_SECONDS) : load();
  }

  private loadSystem(): Promise<StoredProfile[]> {
    return this.prisma.analysisProfile.findMany({
      where: { scope: 'SYSTEM', isActive: true },
      select: PROFILE_SELECT,
    });
  }

  /**
   * Every active override an organisation owns, whatever its kind and level,
   * and the organisation's group tree to walk. The chain is walked in memory
   * rather than with a recursive query: trees in a fleet are a handful of
   * levels deep.
   */
  private async loadOrganization(organizationId: string): Promise<OrganizationProfiles> {
    const [rows, groups] = await Promise.all([
      this.prisma.analysisProfile.findMany({
        where: {
          isActive: true,
          scope: { not: 'SYSTEM' },
          OR: [{ organizationId }, { group: { organizationId } }, { vehicle: { organizationId } }],
        },
        select: PROFILE_SELECT,
      }),
      this.prisma.group.findMany({
        where: { organizationId },
        select: { id: true, parentId: true },
      }),
    ]);
    return { rows, groups };
  }
}
