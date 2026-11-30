import type { FastifyInstance } from 'fastify';
import type { AnalysisProfiles } from '../analysis-config/defaults.js';

/**
 * The profiles of one kind that some layer actually configures, by vehicle,
 * for the cached device index (#114, #115). A vehicle nobody configured is
 * left out, so ingest runs it on the shipped defaults exactly as before.
 *
 * A failure resolves to nothing, the defaults: a profile table that cannot be
 * read must not cost the fleet its telemetry.
 */
export async function configuredProfiles<K extends 'fuel' | 'trip'>(
  fastify: FastifyInstance,
  kind: K,
  vehicleIds: string[]
): Promise<Map<string, AnalysisProfiles[K]>> {
  const result = new Map<string, AnalysisProfiles[K]>();
  if (!fastify.analysisProfile || vehicleIds.length === 0) return result;
  try {
    const resolved = await fastify.analysisProfile.getProfiles(kind, vehicleIds);
    for (const [vehicleId, profile] of resolved) {
      if (profile.appliedLayerIds.length > 0) result.set(vehicleId, profile.config);
    }
  } catch (error) {
    fastify.log.warn({ err: error, kind }, 'Profile resolution failed; using defaults');
  }
  return result;
}
