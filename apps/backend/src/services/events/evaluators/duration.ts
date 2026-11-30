import { compareValues, type DurationTriggerConfig } from '@routly/shared';
import type { NormalizedMessage } from '../../../types/index.js';
import type { DurationState, TriggerEvaluationResult } from '../types.js';
import { numericValue } from './utils.js';

/**
 * Returns the initial (idle) duration state.
 */
export function initialDurationState(): DurationState {
  return { since: null, fired: false };
}

/**
 * Evaluate whether the configured condition has held continuously for at least
 * `minDuration` seconds (and at most `maxDuration` if set), firing ONCE per
 * active period.
 *
 * Stateful: mutates `state` in place. The caller is responsible for prefetching
 * and persisting the state (one batched read/write per webhook batch).
 *
 * - Condition rises -> records the start time.
 * - elapsed >= minDuration (and <= maxDuration) and not yet fired -> fires once.
 * - Condition goes false -> resets so the next active period can fire again.
 * - minDuration === 0 -> fires immediately on the first message where it's true.
 */
export function evaluateDuration(
  message: NormalizedMessage,
  config: DurationTriggerConfig,
  state: DurationState
): TriggerEvaluationResult {
  const { condition } = config;
  const value = condition ? numericValue(message, condition.field) : null;
  const conditionTrue =
    condition != null &&
    value !== null &&
    compareValues(value, condition.operator, condition.value);

  const now = message.timestamp.getTime();

  if (!conditionTrue) {
    // Condition is false — reset the active period.
    state.since = null;
    state.fired = false;
    return { triggered: false };
  }

  // Condition is true — start (or continue) the active period.
  if (state.since === null) {
    state.since = message.timestamp.toISOString();
    state.fired = false;
  }

  if (state.fired) {
    // Already fired for this active period; don't re-fire.
    return { triggered: false };
  }

  const sinceMs = new Date(state.since).getTime();
  const elapsedSeconds = Math.max(0, (now - sinceMs) / 1000);

  const minDuration = config.minDuration ?? 0;
  if (elapsedSeconds < minDuration) {
    return { triggered: false };
  }

  if (config.maxDuration !== undefined && elapsedSeconds > config.maxDuration) {
    // Past the allowed window — mark fired so we don't fire late, and skip.
    state.fired = true;
    return { triggered: false };
  }

  state.fired = true;

  return {
    triggered: true,
    data: {
      field: condition.field,
      operator: condition.operator,
      threshold: condition.value,
      value,
      durationSeconds: elapsedSeconds,
      minDuration,
      ...(config.maxDuration !== undefined ? { maxDuration: config.maxDuration } : {}),
    },
  };
}
