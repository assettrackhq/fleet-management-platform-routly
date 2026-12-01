import type { AlertOverride } from 'fleet-telematics-analytics';
import { deepMerge } from 'fleet-telematics-analytics';
import type { EventTypeWithConfig, MergedEventConfig } from './eventConfigTypes.js';

/**
 * One event type's effective configuration: the event type itself with the
 * fleet's override for that alert folded over it. Written once so the single
 * vehicle and batch paths cannot drift apart.
 */
export function mergeEventConfig(
  baseConfig: EventTypeWithConfig,
  alertOverride?: AlertOverride
): MergedEventConfig {
  let effectiveTriggerConfig = { ...baseConfig.triggerConfig };
  let isEnabled = true;

  if (alertOverride) {
    if (alertOverride.triggerConfig) {
      effectiveTriggerConfig = deepMerge(effectiveTriggerConfig, alertOverride.triggerConfig);
    }
    if (typeof alertOverride.isEnabled === 'boolean') {
      isEnabled = alertOverride.isEnabled;
    }
  }

  return { ...baseConfig, isEnabled, effectiveTriggerConfig };
}
