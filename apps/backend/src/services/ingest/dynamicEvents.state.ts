import { isCalculatorOwnedSlug } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import type { GeofenceData } from 'fleet-telematics-analytics';
import { initialDurationState, initialGeofenceState } from '../events/evaluators/index.js';
import type { DurationState, GeofenceState, MergedEventConfig } from '../events/types.js';
import {
  DYN_STATE_TTL_SECONDS,
  durationStateKey,
  geofenceStateKey,
  isStatefulTrigger,
} from './dynamicEvents.keys.js';

interface StatefulPair {
  vehicleId: string;
  config: MergedEventConfig;
  kind: 'DURATION' | 'GEOFENCE';
  stateKey: string;
}

/** Mutable in-memory state buckets, keyed by `${vehicleId}|${stateKey}`. */
export interface BatchState {
  statefulPairs: StatefulPair[];
  durationStateByKey: Map<string, DurationState>;
  geofenceStateByKey: Map<string, GeofenceState>;
  prefetchedGeofences: Map<string, GeofenceData[]>;
}

/** Identify every (vehicle, stateful-trigger) pair up front. */
function collectStatefulPairs(
  uniqueVehicleIds: string[],
  configsByVehicle: Map<string, MergedEventConfig[]>
): {
  statefulPairs: StatefulPair[];
  durationKeys: Set<string>;
  geofenceKeys: Set<string>;
  vehiclesNeedingGeofences: Set<string>;
} {
  const statefulPairs: StatefulPair[] = [];
  const durationKeys = new Set<string>();
  const geofenceKeys = new Set<string>();
  const vehiclesNeedingGeofences = new Set<string>();

  for (const vehicleId of uniqueVehicleIds) {
    const configs = configsByVehicle.get(vehicleId);
    if (!configs) continue;
    for (const config of configs) {
      if (!config.isEnabled || !isStatefulTrigger(config.triggerType)) continue;
      // These never emit (a calculator reports them instead), so tracking their
      // duration state would be Redis traffic spent on nothing.
      if (isCalculatorOwnedSlug(config.slug)) continue;
      if (config.triggerType === 'DURATION') {
        const stateKey = durationStateKey(config.id);
        durationKeys.add(stateKey);
        statefulPairs.push({ vehicleId, config, kind: 'DURATION', stateKey });
      } else {
        const stateKey = geofenceStateKey(config.id);
        geofenceKeys.add(stateKey);
        vehiclesNeedingGeofences.add(vehicleId);
        statefulPairs.push({ vehicleId, config, kind: 'GEOFENCE', stateKey });
      }
    }
  }

  return { statefulPairs, durationKeys, geofenceKeys, vehiclesNeedingGeofences };
}

/**
 * Prefetch all stateful state in one batched read plus geofences (cached), then
 * build mutable in-memory state per (vehicleId, stateKey), seeded from prefetch.
 */
export async function prefetchBatchState(
  fastify: FastifyInstance,
  uniqueVehicleIds: string[],
  configsByVehicle: Map<string, MergedEventConfig[]>
): Promise<BatchState> {
  const { statefulPairs, durationKeys, geofenceKeys, vehiclesNeedingGeofences } =
    collectStatefulPairs(uniqueVehicleIds, configsByVehicle);

  const allStateKeys = [...durationKeys, ...geofenceKeys];
  let prefetchedStates = new Map<string, Map<string, Record<string, unknown>>>();
  let prefetchedGeofences = new Map<string, GeofenceData[]>();
  if (allStateKeys.length > 0) {
    try {
      prefetchedStates = await fastify.stateManager.getStatesBatch<Record<string, unknown>>(
        allStateKeys,
        uniqueVehicleIds
      );
    } catch (error) {
      fastify.log.warn({ err: error }, 'Failed to prefetch dynamic-event state batch');
    }
  }
  if (vehiclesNeedingGeofences.size > 0) {
    try {
      prefetchedGeofences = await fastify.geofenceConfig.loadGeofencesForVehicles([
        ...vehiclesNeedingGeofences,
      ]);
    } catch (error) {
      fastify.log.warn({ err: error }, 'Failed to prefetch geofences for dynamic-event batch');
    }
  }

  const durationStateByKey = new Map<string, DurationState>();
  const geofenceStateByKey = new Map<string, GeofenceState>();
  for (const pair of statefulPairs) {
    const memKey = `${pair.vehicleId}|${pair.stateKey}`;
    const prefetched = prefetchedStates.get(pair.vehicleId)?.get(pair.stateKey);
    if (pair.kind === 'DURATION') {
      durationStateByKey.set(
        memKey,
        prefetched
          ? { ...initialDurationState(), ...(prefetched as unknown as DurationState) }
          : initialDurationState()
      );
    } else {
      geofenceStateByKey.set(
        memKey,
        prefetched
          ? { ...initialGeofenceState(), ...(prefetched as unknown as GeofenceState) }
          : initialGeofenceState()
      );
    }
  }

  return { statefulPairs, durationStateByKey, geofenceStateByKey, prefetchedGeofences };
}

/** Persist all mutated stateful state in one batched write. */
export async function persistBatchState(
  fastify: FastifyInstance,
  state: BatchState
): Promise<void> {
  const stateUpdates: Array<{
    calculatorName: string;
    deviceKey: string;
    state: Record<string, unknown>;
    ttlSeconds: number;
  }> = [];
  for (const pair of state.statefulPairs) {
    const memKey = `${pair.vehicleId}|${pair.stateKey}`;
    const value =
      pair.kind === 'DURATION'
        ? state.durationStateByKey.get(memKey)
        : state.geofenceStateByKey.get(memKey);
    if (!value) continue;
    stateUpdates.push({
      calculatorName: pair.stateKey,
      deviceKey: pair.vehicleId,
      state: value as unknown as Record<string, unknown>,
      ttlSeconds: DYN_STATE_TTL_SECONDS,
    });
  }
  if (stateUpdates.length > 0) {
    try {
      await fastify.stateManager.setStatesBatch(stateUpdates);
    } catch (error) {
      fastify.log.warn({ err: error }, 'Failed to persist dynamic-event state batch');
    }
  }
}
