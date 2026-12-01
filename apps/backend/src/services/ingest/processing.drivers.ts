import type { FastifyInstance } from 'fastify';
import type { MessageContext } from 'fleet-telematics-analytics';
import type { ActiveDriverState } from '../../plugins/redis/types.js';
import { DriverAssignmentService } from '../drivers/DriverAssignmentService.js';
import { getDriverIdentificationService } from '../drivers/DriverIdentificationService.js';

/**
 * Driver-identification steps of the webhook ingestion pipeline, split out of
 * `processing.ts` to keep both files within the project size limit.
 *
 * Both helpers run on EVERY ingestion path (batch and single message) — see
 * processEvents — so a single message resolves its driver key exactly like a
 * batch does.
 */

/**
 * Resolve driver keys carried by telemetry into driver ids (org-scoped) and
 * mutate each message's `resolvedDriverId` in place. Runs once per batch with a
 * single bulk DB query (cached), so the synchronous DriverCalculator can attribute
 * the active driver without per-message Redis/DB round-trips.
 *
 * Returns the latest resolved active driver per vehicle in the batch (used to
 * persist per-vehicle active-driver state for trip attribution).
 */
export async function resolveDriverKeys(
  fastify: FastifyInstance,
  messageContexts: MessageContext[]
): Promise<Map<string, ActiveDriverState>> {
  const activeByVehicle = new Map<string, ActiveDriverState>();

  const pairs = messageContexts
    .filter((ctx) => ctx.message.driverKey)
    .map((ctx) => ({ organizationId: ctx.organizationId, driverKey: ctx.message.driverKey! }));

  if (pairs.length === 0) return activeByVehicle;

  const service = getDriverIdentificationService(fastify.prisma);
  const resolved = await service.resolveBatch(pairs);

  // Contexts are pre-sorted ascending by timestamp per device, so iterating in
  // order yields the latest resolved driver per vehicle last.
  const lastReadByVehicle = new Map<
    string,
    { driverId: string | null; driverKey: string; at: Date }
  >();

  for (const ctx of messageContexts) {
    const driverKey = ctx.message.driverKey;
    if (!driverKey) continue;
    const driverId = resolved.get(`${ctx.organizationId}:${driverKey}`) ?? null;
    ctx.message.resolvedDriverId = driverId;
    lastReadByVehicle.set(ctx.vehicleId, { driverId, driverKey, at: ctx.message.timestamp });
    if (driverId) {
      activeByVehicle.set(ctx.vehicleId, {
        driverId,
        driverKey,
        since: ctx.message.timestamp.toISOString(),
      });
    }
  }

  // A key that resolves to nobody is the separation code: the fob was taken
  // off the reader, and the shift is over. The live state has to be forgotten
  // as well as the interval closed — it is written with a seven-day TTL and
  // never deleted, so a vehicle went on naming the driver who had left for a
  // week, and every trip in that week was attributed to them while the interval
  // history correctly said the shift had ended.
  const departed = [...lastReadByVehicle.entries()]
    .filter(([, read]) => read.driverId === null)
    .map(([vehicleId]) => vehicleId);
  if (departed.length > 0) {
    try {
      await fastify.stateManager.clearActiveDrivers(departed);
    } catch (error) {
      fastify.log.warn({ err: error }, 'Failed to clear the active driver after a key was removed');
    }
  }

  // Best-effort, like the alert and webhook steps: losing a shift boundary is
  // worth a log line, not a rejected batch of telemetry.
  try {
    await new DriverAssignmentService(fastify.prisma).applyAll(
      [...lastReadByVehicle.entries()].map(([vehicleId, read]) => ({
        vehicleId,
        driverId: read.driverId,
        at: read.at,
        driverKey: read.driverKey,
      }))
    );
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to record driver assignment intervals');
  }

  return activeByVehicle;
}

/**
 * Persist the per-vehicle active driver (resolved from telemetry driver keys)
 * so trip attribution can read it back later (see prepareTripData).
 * One pipelined write; no-op when nothing resolved.
 *
 * Shared by the batch and single-message ingestion paths so BOTH write the same
 * active-driver state — without this the single path silently never identifies
 * a driver and TRIP_END falls back to the static vehicle.driverId.
 */
export async function persistActiveDrivers(
  fastify: FastifyInstance,
  activeDriverByVehicle: Map<string, ActiveDriverState>
): Promise<void> {
  if (activeDriverByVehicle.size === 0) return;
  await fastify.stateManager.setActiveDriversBatch(
    Array.from(activeDriverByVehicle.entries()).map(([vehicleId, state]) => ({
      vehicleId,
      state,
    }))
  );
}
