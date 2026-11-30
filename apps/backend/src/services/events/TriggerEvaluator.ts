import type { TriggerType } from '@prisma/client';
import {
  type DigitalInputTriggerConfig,
  type DurationTriggerConfig,
  type ExpressionTriggerConfig,
  eventTypeOfSlug,
  type GeofenceTriggerConfig,
  isCalculatorOwnedSlug,
  type RangeTriggerConfig,
  type SensorLeapTriggerConfig,
  type SensorValueTriggerConfig,
  type ThresholdTriggerConfig,
} from '@routly/shared';
import type { NormalizedMessage } from '../../types/index.js';
import {
  evaluateDigitalInput,
  evaluateDuration,
  evaluateExpression,
  evaluateGeofence,
  evaluateRange,
  evaluateSensorLeap,
  evaluateSensorValue,
  evaluateThreshold,
  initialDurationState,
  initialGeofenceState,
} from './evaluators/index.js';
import type {
  GeneratedEvent,
  MergedEventConfig,
  StatefulEvaluatorContext,
  TriggerEvaluationResult,
} from './types.js';

/**
 * Evaluate if a message triggers an event based on config.
 *
 * Async dispatcher: stateless evaluators (threshold/range/sensor/etc.) stay
 * synchronous internally but are returned via a Promise. Stateful evaluators
 * (duration, geofence) receive a mutable state context that the caller has
 * prefetched and will persist once per batch.
 */
export async function evaluateTrigger(
  message: NormalizedMessage,
  config: MergedEventConfig,
  previousMessage?: NormalizedMessage,
  context?: StatefulEvaluatorContext
): Promise<TriggerEvaluationResult> {
  if (!config.isEnabled) return { triggered: false };

  // A few slugs describe something a dedicated calculator already reports, in a
  // richer form: `trip` against TRIP_START/TRIP_END, `idle` against
  // IDLE_START/IDLE_END, `speeding` against SPEEDING_START/SPEEDING_END. Letting
  // both fire put the same trip in the feed two or three times over, under a
  // type carrying none of the distance, duration or speed the calculators
  // attach. The row itself still matters — it is where the operator sets the
  // threshold, and ConfigLoader reads it — but it must not speak for itself.
  // `geofence_enter` / `geofence_exit` are the same: GeofenceCalculator writes
  // them for every zone, and a zone on the row would record a crossing twice.
  // So are the three harsh types (HarshEventCalculator, which reads the rows'
  // thresholds) and `fuel_fill` / `fuel_drain` (FuelCalculator, on the fuel
  // module): fired here too, every manoeuvre, fill and drain counted twice.
  if (isCalculatorOwnedSlug(config.slug)) return { triggered: false };

  const triggerConfig = config.effectiveTriggerConfig;
  const triggerType: TriggerType = config.triggerType;

  switch (triggerType) {
    case 'THRESHOLD':
      return evaluateThreshold(message, triggerConfig as unknown as ThresholdTriggerConfig);
    case 'RANGE':
      return evaluateRange(message, triggerConfig as unknown as RangeTriggerConfig);
    case 'SENSOR_VALUE':
      return evaluateSensorValue(
        message,
        triggerConfig as unknown as SensorValueTriggerConfig,
        context?.sensors
      );
    case 'SENSOR_LEAP':
      return evaluateSensorLeap(
        message,
        triggerConfig as unknown as SensorLeapTriggerConfig,
        previousMessage,
        context?.sensors
      );
    case 'DIGITAL_INPUT':
      return evaluateDigitalInput(
        message,
        triggerConfig as unknown as DigitalInputTriggerConfig,
        previousMessage
      );
    case 'EXPRESSION':
      return evaluateExpression(message, triggerConfig as unknown as ExpressionTriggerConfig);
    case 'DURATION': {
      const state = context?.durationState ?? initialDurationState();
      return evaluateDuration(message, triggerConfig as unknown as DurationTriggerConfig, state);
    }
    case 'GEOFENCE': {
      const state = context?.geofenceState ?? initialGeofenceState();
      return evaluateGeofence(
        message,
        triggerConfig as unknown as GeofenceTriggerConfig,
        state,
        context?.geofences,
        context?.logger
      );
    }
    default:
      return { triggered: false };
  }
}

/**
 * Create an event from trigger evaluation result
 */
export function createEventFromTrigger(
  vehicleId: string,
  config: MergedEventConfig,
  message: NormalizedMessage,
  triggerData: Record<string, unknown>
): GeneratedEvent {
  return {
    vehicleId,
    type: eventTypeOfSlug(config.slug),
    timestamp: message.timestamp,
    lat: message.lat ?? undefined,
    lon: message.lon ?? undefined,
    data: {
      ...triggerData,
      severity: config.severity,
      eventTypeId: config.id,
    },
  };
}
