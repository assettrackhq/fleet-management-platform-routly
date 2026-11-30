import type { PrismaClient } from '@prisma/client';
import { countViolations, fetchNames, fetchViolations } from '../driving/fetch.js';
import { pickCriteria, resolveDrivingOptions } from '../driving/options.js';
import { organizationName, scopedVehicles } from './drivingRows.js';
import type { ReportConfig, ViolationsReport } from './types.js';

/**
 * VIOLATIONS report: the violation feed as a file, newest first.
 *
 * The same rows `/v1/analytics/driving/violations` pages through — same
 * vehicles, criteria, severities, minimum value and `drivingScore.since`
 * trim — so a download never lists
 * a violation the screen says was collected before scoring began. No trips:
 * nothing here is scored.
 */

const VIOLATIONS_LIMIT = 10000;

export async function generateViolationsReport(
  prisma: PrismaClient,
  config: ReportConfig
): Promise<ViolationsReport> {
  const empty: ViolationsReport = {
    type: 'VIOLATIONS',
    config,
    rows: [],
    totalCount: 0,
    generatedAt: new Date(),
  };
  if (config.restrictedToEmptyScope || !config.organizationId) return empty;

  const scoped = await scopedVehicles(prisma, config);
  if (scoped.size === 0) return empty;

  const [{ opts, since, defaultCriteria }, orgName] = await Promise.all([
    resolveDrivingOptions(prisma, config.organizationId),
    organizationName(prisma, config.organizationId),
  ]);
  empty.meta = {
    organizationName: orgName,
    timeZone: config.timeZone ?? 'UTC',
    metric: opts.metric,
  };
  const criteria = pickCriteria(config.eventTypes, defaultCriteria);
  const from = since && since > config.from ? since : config.from;
  if (from >= config.to || criteria.length === 0) return empty;

  // Every violation, for the count; names only for the ones that are listed.
  // Capped in the database, not sliced in memory: the unbounded fetch this
  // replaced materialised whole fleets before dropping all but 10k rows.
  // The exact total comes from a COUNT over the same WHERE clause.
  const baseFilter = {
    vehicleIds: [...scoped.keys()],
    driverIds: config.driverIds,
    from,
    to: config.to,
    criteria,
    // The violations tab's own filters, applied as the feed applies them.
    severity: config.severities,
    minValue: config.minValue,
    newestFirst: true,
  };
  const [violations, totalCount] = await Promise.all([
    fetchViolations(prisma, { ...baseFilter, limit: VIOLATIONS_LIMIT + 1 }),
    countViolations(prisma, baseFilter),
  ]);
  const limited = violations.length > VIOLATIONS_LIMIT;
  const listed = limited ? violations.slice(0, VIOLATIONS_LIMIT) : violations;
  const names = await fetchNames(prisma, listed);

  const rows = listed.map((v) => ({
    id: v.id,
    vehicleId: v.vehicleId,
    vehicleName: names.vehicleNames.get(v.vehicleId)?.name ?? null,
    plateNumber: names.vehicleNames.get(v.vehicleId)?.plateNumber ?? null,
    driverId: v.driverId,
    driverName: v.driverId ? (names.driverNames.get(v.driverId) ?? null) : null,
    criterion: v.type,
    criterionName: names.criterionNames.get(v.type) ?? v.type,
    timestamp: v.begin,
    value: v.value,
    severity: v.severity,
    tier: v.tier,
    lat: v.lat,
    lon: v.lon,
  }));

  return {
    ...empty,
    rows,
    totalCount,
    ...(limited
      ? {
          limited: true as const,
          warning: `Limited to the newest ${VIOLATIONS_LIMIT} of ${totalCount} violations`,
        }
      : {}),
  };
}
