import { SYSTEM_STATE_SLUGS } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import type { NormalizedMessage } from '../../types/index.js';
import { violationMetricsOf } from '../driving/customViolations.js';
import type { UnitSensors } from '../events/evaluators/utils.js';
import { createEventFromTrigger, evaluateTrigger } from '../events/index.js';
import type {
  GeneratedEvent,
  MergedEventConfig,
  StatefulEvaluatorContext,
} from '../events/types.js';
import { type ActivityTransition, applyStatefulTransition } from './dynamicEvents.activities.js';
import { durationStateKey, geofenceStateKey } from './dynamicEvents.keys.js';
import type { BatchState } from './dynamicEvents.state.js';

/**
 * Level evaluators report the condition on every message they see, so in
 * STATEFUL mode a repeat while open is the same truth restated — swallowed
 * here rather than spilling one event per message into the feed. DURATION
 * and GEOFENCE edge-fire internally (fired flags), so their events always
 * pass through.
 */
const LEVEL_TRIGGERS = new Set([
  'THRESHOLD',
  'RANGE',
  'SENSOR_VALUE',
  'EXPRESSION',
  'DIGITAL_INPUT',
]);

export const SENSOR_TRIGGERS: ReadonlySet<string> = new Set(['SENSOR_VALUE', 'SENSOR_LEAP']);

/** Iterate one vehicle's messages in timestamp order, mutating state in memory. */
export async function evaluateVehicleMessages(
  fastify: FastifyInstance,
  vehicleId: string,
  configs: MergedEventConfig[],
  messages: NormalizedMessage[],
  state: BatchState,
  openActivities: Map<string, string>,
  transitions: ActivityTransition,
  sensors?: UnitSensors
): Promise<GeneratedEvent[]> {
  const events: GeneratedEvent[] = [];
  const geofences = state.prefetchedGeofences.get(vehicleId);
  let previousMessage: NormalizedMessage | undefined;

  for (const message of messages) {
    for (const config of configs) {
      if (!config.isEnabled) continue;
      // System states never evaluate on ingest: they have no trigger to run
      // (locked, empty config) and are derived at read from live telemetry.
      if (SYSTEM_STATE_SLUGS.includes(config.slug as (typeof SYSTEM_STATE_SLUGS)[number])) continue;

      let context: StatefulEvaluatorContext | undefined;
      let conditionState:
        | { kind: 'duration'; ref: { since: string | null } }
        | { kind: 'geofence'; ref: { inside: boolean } }
        | undefined;
      if (config.triggerType === 'DURATION') {
        const ref =
          state.durationStateByKey.get(`${vehicleId}|${durationStateKey(config.id)}`) ?? null;
        if (ref) conditionState = { kind: 'duration', ref };
        context = { ...(ref ? { durationState: ref } : {}), logger: fastify.log };
      } else if (config.triggerType === 'GEOFENCE') {
        const ref =
          state.geofenceStateByKey.get(`${vehicleId}|${geofenceStateKey(config.id)}`) ?? null;
        if (ref) conditionState = { kind: 'geofence', ref };
        context = { ...(ref ? { geofenceState: ref } : {}), geofences, logger: fastify.log };
      } else if (sensors && SENSOR_TRIGGERS.has(config.triggerType)) {
        context = { sensors };
      }
      // The prefetched state goes in as the evaluator's own state, not only as
      // the condition readout: both evaluators mutate what they are handed, and
      // a fresh object per message reads as a first observation every time —
      // which fires nothing and wipes the persisted side on the way out.
      // `geofences` go in either way; without them no zone resolves at all.

      const result = await evaluateTrigger(message, config, previousMessage, context);
      const fired = result.triggered && result.data !== undefined;

      if (config.stateMode === 'STATEFUL') {
        let conditionTrue =
          conditionState?.kind === 'geofence'
            ? conditionState.ref.inside === true
            : result.triggered;
        let begin: Date | undefined;
        if (conditionState?.kind === 'duration') {
          // A DURATION stint is a state only once minDuration has held: the
          // row opens on the message that fires, dated from when the
          // condition turned true, and a shorter stint writes no row at all.
          const { since } = conditionState.ref;
          const open = openActivities.has(`${vehicleId}|${config.slug}`);
          conditionTrue = since !== null && (open || fired);
          if (since !== null) begin = new Date(since);
        }
        const emit = applyStatefulTransition({
          openActivities,
          transitions,
          vehicleId,
          slug: config.slug,
          conditionTrue,
          fired,
          level: LEVEL_TRIGGERS.has(config.triggerType),
          at: message.timestamp,
          begin,
          severity: config.severity,
          metrics: violationMetricsOf(config),
        });
        if (emit && result.data) {
          events.push(createEventFromTrigger(vehicleId, config, message, result.data));
        }
      } else if (fired && result.data) {
        events.push(createEventFromTrigger(vehicleId, config, message, result.data));
        // A point event has no interval; an eco-driving one is written as an
        // instant one so it is a violation like any other.
        const metrics = violationMetricsOf(config);
        if (metrics) {
          transitions.opens.push({
            vehicleId,
            type: config.slug,
            begin: message.timestamp,
            end: message.timestamp,
            severity: config.severity,
            metrics,
          });
        }
      }
    }
    previousMessage = message;
  }

  return events;
}
