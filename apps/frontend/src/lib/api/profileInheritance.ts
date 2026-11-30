import type { paths } from '@routly/sdk';
import type { AnalysisProfileKind } from './analysisProfiles';
import { request, sdk } from './client';

type InheritanceResponse =
  paths['/v1/analysis-profiles/inheritance']['get']['responses'][200]['content']['application/json'];

/** The rung a value comes from: the system, the organisation, a group, or the unit. */
export type FieldSource = InheritanceResponse['sources'][string];

/** One rung a profile is edited at (#115). */
export type ProfileTarget =
  | { scope: 'ORGANIZATION' }
  | { scope: 'GROUP'; groupId: string }
  | { scope: 'VEHICLE'; vehicleId: string };

/** A profile at one rung: what runs there, what it inherits, and who set each value. */
export interface ProfileInheritance<TConfig> {
  scope: ProfileTarget['scope'];
  config: TConfig;
  inherited: TConfig;
  sources: Record<string, FieldSource>;
  inheritedSources: Record<string, FieldSource>;
  own: { id: string; config: Partial<TConfig>; version: number } | null;
}

export async function getProfileInheritance<TConfig>(
  kind: AnalysisProfileKind,
  target: ProfileTarget
): Promise<ProfileInheritance<TConfig>> {
  const query = {
    kind,
    ...(target.scope === 'GROUP' ? { groupId: target.groupId } : {}),
    ...(target.scope === 'VEHICLE' ? { vehicleId: target.vehicleId } : {}),
  };
  // The schema types the configs as open objects; callers read their kind's shape.
  const response = await request(
    sdk.GET('/v1/analysis-profiles/inheritance', { params: { query } })
  );
  return response as unknown as ProfileInheritance<TConfig>;
}

/** Removes a rung's own layer, so it inherits every value again. */
export async function deleteAnalysisProfile(id: string): Promise<void> {
  await request(sdk.DELETE('/v1/analysis-profiles/{id}', { params: { path: { id } } }));
}
