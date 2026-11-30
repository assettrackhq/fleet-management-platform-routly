import type { DigitalInputTriggerConfig, SensorLeapTriggerConfig } from '@routly/shared';
import type { NormalizedMessage } from '../../../types/index.js';
import type { TriggerEvaluationResult } from '../types.js';
import { getParameterValue, sensorNumber, type UnitSensors } from './utils.js';

export function evaluateSensorLeap(
  message: NormalizedMessage,
  config: SensorLeapTriggerConfig,
  previousMessage?: NormalizedMessage,
  units?: UnitSensors
): TriggerEvaluationResult {
  if (!previousMessage) return { triggered: false };

  const currentValue = sensorNumber(message, config.sensor, units);
  const previousValue = sensorNumber(previousMessage, config.sensor, units);
  if (currentValue === null || previousValue === null) return { triggered: false };

  if (config.maxInterval !== undefined) {
    const seconds = (message.timestamp.getTime() - previousMessage.timestamp.getTime()) / 1000;
    if (seconds > config.maxInterval) return { triggered: false };
  }

  const change = currentValue - previousValue;
  if (Math.abs(change) < config.minChange) return { triggered: false };

  const direction = config.direction ?? 'both';
  const directionMatch =
    direction === 'both' ||
    (direction === 'increase' && change > 0) ||
    (direction === 'decrease' && change < 0);
  if (!directionMatch) return { triggered: false };

  return {
    triggered: true,
    data: {
      sensor: config.sensor,
      previousValue,
      currentValue,
      change,
      direction: change > 0 ? 'increase' : 'decrease',
    },
  };
}

/** Bit `inputNumber` of the `din` bitmask; null when the message carries none. */
function inputBit(message: NormalizedMessage, inputNumber: number): boolean | null {
  const din = getParameterValue(message, 'din');
  if (typeof din !== 'number') return null;
  return Math.floor(din / 2 ** inputNumber) % 2 === 1;
}

export function evaluateDigitalInput(
  message: NormalizedMessage,
  config: DigitalInputTriggerConfig,
  previousMessage?: NormalizedMessage
): TriggerEvaluationResult {
  const on = inputBit(message, config.inputNumber);
  if (on === null) return { triggered: false };

  const triggerOn = config.triggerOn ?? 'on';
  let triggered: boolean;
  if (triggerOn === 'change') {
    const before = previousMessage ? inputBit(previousMessage, config.inputNumber) : null;
    triggered = before !== null && before !== on;
  } else {
    triggered = on === (triggerOn === 'on');
  }
  if (!triggered) return { triggered: false };

  return { triggered: true, data: { inputNumber: config.inputNumber, state: on } };
}
