import type { FastifyInstance } from 'fastify';
import type { Event } from '../../types/index.js';
import { AnalysisProfileService } from '../analysis-config/AnalysisProfileService.js';
import type { ScoringProfile } from '../analysis-config/defaults.js';
import { effectiveTripProfile } from '../analysis-config/tripProfile.js';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { type RecalcModule, RecalculationJob } from '../recalculation/RecalculationJob.js';
import { resolveUnitSensors, SENSOR_ROW_SELECT } from '../sensors/unit/index.js';
import { replaceTrips } from './replaceTrips.js';
import { TripReplay } from './replayTrips.js';

const LEAD_IN_MS = 6 * 60 * 60 * 1000;
const HARSH_TYPES = ['HARSH_ACCELERATION', 'HARSH_BRAKING', 'HARSH_CORNERING'];

/**
 * Recalculating a unit's trips over a period after its trip detection changed
 * (#115), on the job runner the fuel module's recalculation uses. Six hours
 * before the period are read and not written, so a trip already under way at
 * its start is found where it began. Detection runs chunk by chunk; the trips
 * are written once, over the whole period, so they can be matched to the
 * stored ones across chunk boundaries — see `replaceTrips`.
 *
 * What a replay cannot see: the stored telemetry keeps the normalized columns,
 * not the raw parameters. A chosen ignition sensor other than the channel is
 * not read — trips are cut on the stored ignition — and neither is the
 * private-use sensor: a trip keeps the type it has. Engine RPM is not stored
 * either, so a trip whose bounds moved is scored without its over-revving.
 */
const tripModule: RecalcModule = {
  key: 'trip',
  async prepare(fastify, vehicleId, period, context) {
    const { prisma } = fastify;
    const vehicle = await prisma.vehicle
      .findUnique({
        where: { id: vehicleId },
        select: {
          ...currentDeviceOf({
            ...deviceIdentitySelect.select,
            deviceType: { select: { protocol: true } },
          }),
          assetClass: true,
          speedLimit: true,
          ownSensors: true,
          sensors: { select: SENSOR_ROW_SELECT },
        },
      })
      .then((row) => (row ? withDeviceIdentity(row) : null));
    if (!vehicle) throw new Error('The unit has no device to recalculate from');
    const profiles = new AnalysisProfileService(prisma);
    const resolved = await profiles.getProfile('trip', vehicleId);
    const configured = resolved.appliedLayerIds.length > 0;
    // Unconfigured, a unit runs on the calculator's own defaults, as live; an
    // unpowered one never on ignition, which the store cannot tell from "off".
    const profile =
      configured || vehicle.assetClass === 'UNPOWERED'
        ? effectiveTripProfile(resolved.config, vehicle.assetClass)
        : undefined;
    const unit = resolveUnitSensors(vehicle);
    const channels = unit.config;
    const harsh = await prisma.event.findMany({
      where: {
        vehicleId,
        type: { in: HARSH_TYPES },
        timestamp: { gte: new Date(period.from.getTime() - LEAD_IN_MS), lt: period.to },
      },
      orderBy: { timestamp: 'asc' },
      select: { type: true, timestamp: true },
    });
    const replay = new TripReplay(vehicleId, {
      profile,
      readsIgnition: Boolean(channels.ignition),
      since: period.from,
      scoring: (await profiles.getProfile('scoring', vehicleId)).config as ScoringProfile,
      speedLimit: vehicle.speedLimit,
      harsh: harsh.map((e) => ({
        vehicleId,
        type: e.type as Event['type'],
        timestamp: e.timestamp,
        data: {},
      })),
    });

    const found: Event[] = [];
    return {
      leadInMs: LEAD_IN_MS,
      detect: (rows) => replay.detect(rows),
      replace: async (_from, _to, events) => {
        found.push(...events);
        return { added: 0, removed: 0 };
      },
      finish: async (blind) => {
        const written = await replaceTrips(
          prisma,
          { vehicleId, organizationId: context.organizationId, actorId: context.actorId },
          period.from,
          period.to,
          found,
          blind
        );
        if (written.log.length > 0) {
          fastify.log.info(
            { vehicleId, changes: written.log },
            'Trip recalculation carried trips over'
          );
        }
        // Moved and new trips have no addresses yet; the geocoder fills them in.
        if (written.added > 0) fastify.geocoding?.trigger();
        return written;
      },
    };
  },
};

export class TripRecalculation extends RecalculationJob {
  /** `rowLimit` is the rows read per page; only a test sets it. */
  constructor(fastify: FastifyInstance, rowLimit?: number) {
    super(fastify, tripModule, rowLimit);
  }
}
