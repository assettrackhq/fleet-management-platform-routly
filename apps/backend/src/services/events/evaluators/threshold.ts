import {
  compareValues,
  type RangeTriggerConfig,
  type SensorValueTriggerConfig,
  type ThresholdTriggerConfig,
} from '@routly/shared';
import type { NormalizedMessage } from '../../../types/index.js';
import type { TriggerEvaluationResult } from '../types.js';
import { numericValue, sensorNumber, type UnitSensors } from './utils.js';

export function evaluateThreshold(
  message: NormalizedMessage,
  config: ThresholdTriggerConfig
): TriggerEvaluationResult {
  const value = numericValue(message, config.field);
  if (value === null || !compareValues(value, config.operator, config.value)) {
    return { triggered: false };
  }

  return {
    triggered: true,
    data: {
      field: config.field,
      value,
      threshold: config.value,
      operator: config.operator,
      excess: Math.abs(value - config.value),
    },
  };
}

export function evaluateRange(
  message: NormalizedMessage,
  config: RangeTriggerConfig
): TriggerEvaluationResult {
  const value = numericValue(message, config.field);
  if (value === null) return { triggered: false };

  const inside =
    (config.min === undefined || value >= config.min) &&
    (config.max === undefined || value <= config.max);
  const inRange = config.inRange ?? true;
  if (inside !== inRange) return { triggered: false };

  return {
    triggered: true,
    data: { field: config.field, value, min: config.min, max: config.max, inRange },
  };
}

export function evaluateSensorValue(
  message: NormalizedMessage,
  config: SensorValueTriggerConfig,
  units?: UnitSensors
): TriggerEvaluationResult {
  const value = sensorNumber(message, config.sensor, units);
  if (value === null || !compareValues(value, config.operator, config.value)) {
    return { triggered: false };
  }

  return {
    triggered: true,
    data: { sensor: config.sensor, value, threshold: config.value, operator: config.operator },
  };
}
