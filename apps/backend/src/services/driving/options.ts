/**
 * Driving Score profile resolution, shared by the analytics routes and the
 * trip score.
 *
 * Settings come from the organisation's `scoring` profile with schema
 * defaults when the fleet has not switched the feature on (absent means
 * defaults, not an error — the data exists either way). The criterion list
 * is a request filter, or every calculator with a `scoring` block.
 */

import type { PrismaClient } from '@prisma/client';
import { AnalysisProfileService } from '../analysis-config/AnalysisProfileService.js';
import type { ScoreOptions } from './score.js';

const DEFAULT_DRIVING_OPTIONS: ScoreOptions = {
  metric: 'distance',
  bands: { excellent: 95, good: 80, average: 60 },
  minDistanceKm: 10,
};

export interface DrivingProfileOptions {
  opts: ScoreOptions;
  /** Violations count from this moment; null counts everything. */
  since: Date | null;
  /** Default criteria when the request names none. */
  defaultCriteria: string[];
}

export async function resolveDrivingOptions(
  prisma: PrismaClient,
  organizationId: string
): Promise<DrivingProfileOptions> {
  const profiles = new AnalysisProfileService(prisma);
  const scoring = await profiles.getOrganizationProfile('scoring', organizationId);
  const drivingScore = (
    scoring.config as { drivingScore?: ScoreOptions & { since?: string | null } } | null
  )?.drivingScore;
  const opts: ScoreOptions = {
    metric: drivingScore?.metric ?? DEFAULT_DRIVING_OPTIONS.metric,
    bands: drivingScore?.bands ?? DEFAULT_DRIVING_OPTIONS.bands,
    minDistanceKm: drivingScore?.minDistanceKm ?? DEFAULT_DRIVING_OPTIONS.minDistanceKm,
  };
  const since = drivingScore?.since ? new Date(drivingScore.since) : null;

  const calculators = await profiles.getOrganizationProfile('calculators', organizationId);
  const defaultCriteria = Object.entries(
    (calculators.config ?? {}) as Record<string, { scoring?: unknown }>
  )
    .filter(([, doc]) => doc?.scoring != null)
    .map(([slug]) => slug);

  // A configured eco-driving type (the organisation's own, or a system one a
  // calculator does not own) scores too: its intervals carry a weight from
  // its severity, stamped on ingest (`violationMetricsOf`).
  const configured = await prisma.eventTypeConfig.findMany({
    where: {
      domain: 'ECO_DRIVING',
      isActive: true,
      OR: [{ organizationId: null }, { organizationId }],
    },
    select: { slug: true },
  });
  for (const { slug } of configured) {
    if (!defaultCriteria.includes(slug)) defaultCriteria.push(slug);
  }

  return {
    opts,
    since: since && !Number.isNaN(since.getTime()) ? since : null,
    defaultCriteria,
  };
}

/**
 * The criteria a request scores against: the ones it names that are scoring
 * criteria, or every one when it names none.
 *
 * Unknown slugs are dropped, as the severity and tier filters drop theirs —
 * otherwise `criteria=trip` would count every journey as a violation. A
 * request naming only unknown slugs gets nothing, not the defaults: it asked
 * for something specific.
 */
export function pickCriteria(requested: string[] | undefined, defaults: string[]): string[] {
  if (!requested || requested.length === 0) return defaults;
  const known = new Set(defaults);
  return [...new Set(requested)].filter((slug) => known.has(slug));
}
