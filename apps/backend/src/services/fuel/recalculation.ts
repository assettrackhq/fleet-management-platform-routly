import type { FastifyInstance } from 'fastify';
import { AnalysisProfileService } from '../analysis-config/AnalysisProfileService.js';
import { effectiveFuelProfile, type FuelProfile } from '../analysis-config/fuelProfile.js';
import { rowsToMessages } from '../calculators/engine/replayMessages.js';
import { MIN_HISTORY } from '../calculators/FuelCalculator.js';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { type RecalcModule, RecalculationJob } from '../recalculation/RecalculationJob.js';
import { FuelReplay, replaceFuelEvents } from './replayFuel.js';

export { MAX_RECALC_DAYS } from '../recalculation/RecalculationJob.js';

/**
 * The longest a reading may take to arrive for the lead-in to still hold the
 * readings detection compares — a parked unit, which is where fills and
 * drains happen, may report only every few minutes.
 * note: a device reporting less often than this starts the period short of
 * history; the lead-in is rounded up to a six-hour chunk, which covers ~24 h
 * of readings for the shipped window, so only a sparser device is affected.
 */
const SLOWEST_READING_MS = 15 * 60 * 1000;

/**
 * How far before the period fuel detection must read to stand at `from` as
 * live detection stood (#215): the readings `FuelCalculator` compares — the
 * latest `smoothingWindow` against the ones before, two windows and never
 * fewer than ten readings kept — and then the longest any state reaches
 * forward from an event: a merge window, which swallows a second rise or fall
 * after a fill or drain, or the settle time a pending fill is held for.
 */
function fuelLeadInMs(p: FuelProfile): number {
  const readings = Math.max(MIN_HISTORY, 2 * p.smoothingWindow);
  return readings * SLOWEST_READING_MS + Math.max(p.fillMergeMs, p.drainMergeMs, p.fillSettleMs);
}

/**
 * Recalculating a unit's fills and drains over a period after its fuel module
 * changed (#114), on the shared job runner: chunked, in the background, one
 * per organisation at a time.
 */
const fuelModule: RecalcModule = {
  key: 'fuel',
  async prepare(fastify, vehicleId, period) {
    const { prisma } = fastify;
    const vehicle = await prisma.vehicle
      .findUnique({
        where: { id: vehicleId },
        select: { ...currentDeviceOf(deviceIdentitySelect.select), assetClass: true },
      })
      .then((row) => (row ? withDeviceIdentity(row) : null));
    if (!vehicle) throw new Error('The unit has no device to recalculate from');
    if (vehicle.assetClass === 'UNPOWERED') throw new Error('An unpowered unit has no fuel module');
    const resolved = await new AnalysisProfileService(prisma).getProfile('fuel', vehicleId);
    const profile = effectiveFuelProfile(resolved.config, vehicle.assetClass);
    const replay = new FuelReplay(vehicleId, profile);
    return {
      leadInMs: fuelLeadInMs(profile),
      detect: (rows) => replay.detect(rowsToMessages(rows)),
      // A fill detected in the lead-in and settled after `from` still carries
      // the time it began; before the period, it is not this run's to write.
      replace: (from, to, events) =>
        replaceFuelEvents(
          prisma,
          vehicleId,
          from,
          to,
          events.filter((e) => e.timestamp >= period.from)
        ),
    };
  },
};

export class FuelRecalculation extends RecalculationJob {
  /** `rowLimit` is the rows read per page; only a test sets it. */
  constructor(fastify: FastifyInstance, rowLimit?: number) {
    super(fastify, fuelModule, rowLimit);
  }
}
