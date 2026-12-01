import type { FastifyInstance } from 'fastify';
import {
  getCalculatorNames,
  IntervalEngine,
  type MessageContext,
  processMessagesBatch,
} from 'fleet-telematics-analytics';
import type { ActiveDriverState } from '../../plugins/redis/types.js';
import type { Event, NormalizedMessage } from '../../types/index.js';
import { routlyContext } from '../calculators/routlyContext.js';
import { trackDiagnosticCodes } from '../diagnostics/DiagnosticCodeService.js';
import { type AccumulatorReadings, AccumulatorService } from '../sensors/AccumulatorService.js';
import { evaluateDynamicEventsBatch } from './index.js';
import { persistActiveDrivers, resolveDriverKeys } from './processing.drivers.js';
import { prefetchFleetConfig } from './processing.profiles.js';

/**
 * A vehicle's sensor mapping, or the standard Flespi one when it has none.
 * `{}` is treated as "unconfigured" rather than "configured with nothing".
 */

export async function processEvents(
  fastify: FastifyInstance,
  messageContexts: MessageContext[],
  deviceKeys: Set<string>
) {
  let calculatorEvents: Event[] = [];
  let dynamicEvents: Event[] = [];
  let processingErrors = 0;

  if (messageContexts.length === 0) {
    return { calculatorEvents, dynamicEvents, processingErrors };
  }

  // Resolve telemetry driver keys -> driver ids before calculators run so the
  // DriverCalculator can attribute the active driver synchronously.
  let activeDriverByVehicle = new Map<string, ActiveDriverState>();
  try {
    activeDriverByVehicle = await resolveDriverKeys(fastify, messageContexts);
  } catch (error) {
    processingErrors++;
    fastify.log.error({ err: error }, 'Driver key resolution failed');
  }

  // Calculator events (trips, idle, etc.)
  try {
    const calculatorNames = getCalculatorNames();
    const prefetchedStates = await fastify.stateManager.getStatesBatch<Record<string, unknown>>(
      calculatorNames,
      Array.from(deviceKeys)
    );
    const uniqueVehicleIds = [...new Set(messageContexts.map((ctx) => ctx.vehicleId))];
    const prefetched = await prefetchFleetConfig(fastify, uniqueVehicleIds);

    const { events, stateUpdates } = processMessagesBatch(
      messageContexts,
      prefetchedStates,
      prefetched.configs,
      fastify.eventConfig,
      prefetched.geofences,
      // Trip profiles ride on each message context, from the device index (#115).
      undefined,
      prefetched.scoringProfiles
    );
    calculatorEvents = events;
    // Two pipelined writes to different Redis keys, with nothing between them
    // to order: calculator state, and the per-vehicle active driver that trip
    // attribution reads back later.
    await Promise.all([
      fastify.stateManager.setStatesBatch(stateUpdates),
      persistActiveDrivers(fastify, activeDriverByVehicle),
    ]);
  } catch (error) {
    processingErrors++;
    fastify.log.error({ err: error }, 'Calculator processing failed');
  }

  // Dynamic events from EventConfigService
  if (fastify.eventConfig) {
    try {
      const vehicleIds = messageContexts.map((ctx) => ctx.vehicleId);
      const messagesByVehicle = new Map<string, NormalizedMessage[]>();
      for (const ctx of messageContexts) {
        const msgs = messagesByVehicle.get(ctx.vehicleId) || [];
        msgs.push(ctx.message);
        messagesByVehicle.set(ctx.vehicleId, msgs);
      }
      dynamicEvents = await evaluateDynamicEventsBatch(fastify, vehicleIds, messagesByVehicle);
      // Fault codes (#379): their events ride the same path as any other.
      try {
        dynamicEvents.push(...(await trackDiagnosticCodes(fastify, messagesByVehicle)));
      } catch (error) {
        fastify.log.warn({ err: error }, 'Failed to track diagnostic codes');
      }
    } catch (error) {
      processingErrors++;
      // Serialise the error: pino renders a bare `Error` as `{}` here, which
      // left the log saying only that something had failed.
      fastify.log.error({ err: error }, 'Dynamic event processing failed');
    }
  }

  // Messages regrouped by vehicle, which is how both the accumulators and the
  // engine read them: each wants one vehicle's messages in order.
  const byVehicle = new Map<string, { organizationId: string; messages: typeof messageContexts }>();
  for (const ctx of messageContexts) {
    const entry = byVehicle.get(ctx.vehicleId) ?? {
      organizationId: ctx.organizationId,
      messages: [],
    };
    entry.messages.push(ctx);
    byVehicle.set(ctx.vehicleId, entry);
  }

  const forEngine = [...byVehicle.entries()].map(([vehicleId, entry]) => ({
    vehicleId,
    organizationId: entry.organizationId,
    messages: entry.messages.map((ctx) => ctx.message),
  }));

  /**
   * Odometers and engine hours, before the calculators and in their own catch.
   *
   * These are running totals a service schedule is read off, and they have no
   * business depending on whether some fleet's calculator document parses. The
   * engine gets the readings so a selector can compare against a current one.
   */
  let accumulators: AccumulatorReadings = new Map();
  try {
    accumulators = await new AccumulatorService(fastify).apply(forEngine);
  } catch (error) {
    fastify.log.error({ err: error }, 'Accumulators failed');
  }

  // The interval engine, beside the calculators rather than instead of them.
  // Best-effort for the same reason the alert pipeline is: a configuration
  // mistake in one fleet's calculator must not reject another fleet's
  // telemetry, and the events above are already written either way.
  try {
    const result = await new IntervalEngine(routlyContext(fastify)).process(
      forEngine,
      accumulators
    );

    if (result.intervalsWritten > 0) {
      fastify.log.debug({ intervals: result.intervalsWritten }, 'Interval engine closed intervals');
    }

    // An interval opening or closing is something a fleet can be alerted about,
    // and the pipeline that fans out to in-app, email, webhook and push already
    // exists. A transition is handed over shaped like an event rather than
    // given a delivery path of its own — one place decides who is told.
    if (result.transitions.length > 0) {
      const { AlertPipeline } = await import('../alerts/AlertPipeline.js');
      await new AlertPipeline(fastify).process(result.transitions);
    }
  } catch (error) {
    fastify.log.warn({ err: error }, 'Interval engine failed');
  }

  return { calculatorEvents, dynamicEvents, processingErrors };
}

/**
 * Single-message ingestion entry point.
 *
 * The calculator-level `processMessage` (services/calculators) runs the
 * calculators but does NOT resolve telemetry driver keys or write active-driver
 * state, so on that path TRIP_END always fell back to the static vehicle driver.
 * This wraps the message in a one-element batch and routes it through the SAME
 * `processEvents` the batch path uses, so a single message resolves the driver
 * key and writes active-driver state identically to the batch path.
 */
export async function processSingleMessage(
  fastify: FastifyInstance,
  context: MessageContext
): Promise<{ calculatorEvents: Event[]; dynamicEvents: Event[]; processingErrors: number }> {
  return processEvents(fastify, [context], new Set([context.deviceKey]));
}
