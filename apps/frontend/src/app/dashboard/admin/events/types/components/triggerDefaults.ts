import type {
  DigitalInputTriggerConfig,
  DurationTriggerConfig,
  ExpressionTriggerConfig,
  GeofenceTriggerConfig,
  RangeTriggerConfig,
  SensorLeapTriggerConfig,
  SensorValueTriggerConfig,
  ThresholdTriggerConfig,
} from '@routly/shared';
import type { TriggerType } from '../types';

/**
 * The settings a trigger type starts with, in the shape `@routly/shared`
 * declares for it — the one the API stores and the evaluator reads. Every
 * value the form shows is in here, so what is on screen is what is saved:
 * an operator the select displayed but nobody picked would be missing from
 * the request.
 */
const DEFAULTS = {
  THRESHOLD: {
    field: 'speed',
    operator: 'gt',
    value: 0,
    unit: 'km/h',
  } satisfies ThresholdTriggerConfig,
  RANGE: {
    field: 'speed',
    min: 0,
    max: 100,
    inRange: true,
    unit: 'km/h',
  } satisfies RangeTriggerConfig,
  DURATION: {
    condition: { field: 'speed', operator: 'eq', value: 0 },
    minDuration: 60,
  } satisfies DurationTriggerConfig,
  // No geofence until one is picked; the API refuses the save until then.
  GEOFENCE: { geofenceId: '', mode: 'inside' } satisfies GeofenceTriggerConfig,
  SENSOR_VALUE: { sensor: '', operator: 'gt', value: 0 } satisfies SensorValueTriggerConfig,
  SENSOR_LEAP: { sensor: '', direction: 'both', minChange: 1 } satisfies SensorLeapTriggerConfig,
  DIGITAL_INPUT: { inputNumber: 0, triggerOn: 'on' } satisfies DigitalInputTriggerConfig,
  EXPRESSION: { expression: '', variables: {} } satisfies ExpressionTriggerConfig,
};

export function defaultTriggerConfig(type: TriggerType): Record<string, unknown> {
  return structuredClone(DEFAULTS[type]);
}
