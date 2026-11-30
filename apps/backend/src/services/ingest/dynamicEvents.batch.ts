import { SYSTEM_STATE_SLUGS } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import type { NormalizedMessage } from '../../types/index.js';
import type { GeneratedEvent, MergedEventConfig } from '../events/types.js';
import { OFFLINE_SLUG } from '../offline/plan.js';
import type { SensorDefinitions } from '../sensors/definitions.js';
import { resolveMappings } from '../sensors/mappings.js';
import { resolveSensorTypes, type SensorNamesByType } from '../sensors/unitTypes.js';
import {
  emptyTransitions,
  persistActivityTransitions,
  prefetchOpenActivities,
} from './dynamicEvents.activities.js';
import { attachSensorValues } from './dynamicEvents.capture.js';
import { evaluateVehicleMessages, SENSOR_TRIGGERS } from './dynamicEvents.evaluate.js';
import { closeOfflineOnMessages } from './dynamicEvents.offline.js';
import { persistBatchState, prefetchBatchState } from './dynamicEvents.state.js';

/**
 * Batch hot-path evaluator. Prefetches stateful state for all (vehicle, stateful
 * trigger) pairs in ONE batched read, mutates state in memory while iterating each
 * vehicle's messages in timestamp order, then persists once in a single batched write.
 * No per-message Redis I/O.
 */
export async function evaluateDynamicEventsBatch(
  fastify: FastifyInstance,
  vehicleIds: string[],
  messagesByVehicle: Map<string, NormalizedMessage[]>
): Promise<GeneratedEvent[]> {
  const allEvents: GeneratedEvent[] = [];
  const uniqueVehicleIds = [...new Set(vehicleIds)];

  let configsByVehicle = new Map<string, MergedEventConfig[]>();
  try {
    configsByVehicle = await fastify.eventConfig.getAllMergedConfigsForVehicles(uniqueVehicleIds);
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to get event configs for vehicle batch');
  }

  const state = await prefetchBatchState(fastify, uniqueVehicleIds, configsByVehicle);

  // Open Activities for the batch's stateful configs: one query, matched in
  // memory per message below. System states never open rows on ingest; the
  // one that has rows at all, offline, is opened by the offline monitor and
  // rides this same lookup so its next message can close it.
  const statefulSlugs = new Set<string>();
  for (const configs of configsByVehicle.values()) {
    for (const config of configs) {
      if (
        config.isEnabled &&
        config.stateMode === 'STATEFUL' &&
        !(SYSTEM_STATE_SLUGS as readonly string[]).includes(config.slug)
      ) {
        statefulSlugs.add(config.slug);
      }
    }
  }
  const begins = new Map<string, Date>();
  const openActivities = await prefetchOpenActivities(
    fastify,
    uniqueVehicleIds,
    [...statefulSlugs, OFFLINE_SLUG],
    begins
  );
  const transitions = emptyTransitions();
  closeOfflineOnMessages({
    vehicleIds: uniqueVehicleIds,
    messagesByVehicle,
    openActivities,
    begins,
    transitions,
  });

  // A unit's sensors by type, read only when a SENSOR_* trigger is in play.
  const needsSensors = [...configsByVehicle.values()].some((configs) =>
    configs.some((config) => config.isEnabled && SENSOR_TRIGGERS.has(config.triggerType))
  );
  let typesByVehicle: Map<string, SensorNamesByType> | undefined;
  let definitionsByVehicle: Map<string, SensorDefinitions> | undefined;
  if (needsSensors) {
    // Best effort: without them a sensor trigger reads the message as before.
    try {
      [typesByVehicle, definitionsByVehicle] = await Promise.all([
        resolveSensorTypes(fastify),
        resolveMappings(fastify),
      ]);
    } catch (error) {
      fastify.log.warn({ err: error }, 'Failed to resolve unit sensors for event triggers');
    }
  }

  for (const vehicleId of uniqueVehicleIds) {
    const configs = configsByVehicle.get(vehicleId);
    if (!configs) continue;
    const types = typesByVehicle?.get(vehicleId);
    const sensors = types
      ? { types, definitions: definitionsByVehicle?.get(vehicleId) ?? {} }
      : undefined;
    const messages = messagesByVehicle.get(vehicleId) || [];
    const events = await evaluateVehicleMessages(
      fastify,
      vehicleId,
      configs,
      messages,
      state,
      openActivities,
      transitions,
      sensors
    );
    allEvents.push(...events);
  }

  await persistBatchState(fastify, state);
  await persistActivityTransitions(fastify, transitions);
  await attachSensorValues(fastify, allEvents, configsByVehicle);
  return allEvents;
}
