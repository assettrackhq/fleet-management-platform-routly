import { parseTriggerConfig, type TriggerType, TriggerTypes } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { formDefaults } from '../formDefaults';
import { defaultTriggerConfig } from '../triggerDefaults';

/** What the operator has to type before a save: the names the form cannot guess. */
const TYPED: Partial<Record<TriggerType, Record<string, unknown>>> = {
  GEOFENCE: { geofenceId: 'gf-1' },
  SENSOR_VALUE: { sensor: 'temperature' },
  SENSOR_LEAP: { sensor: 'fuel_level' },
  EXPRESSION: { expression: 'speed > 90' },
};

describe('defaultTriggerConfig', () => {
  it.each(TriggerTypes)('starts %s in the shape the API stores and the evaluator reads', (type) => {
    const config = { ...defaultTriggerConfig(type), ...TYPED[type] };
    expect(parseTriggerConfig(type, config)).toMatchObject({ success: true, data: config });
  });

  it('gives a new event type a threshold that saves as shown', () => {
    const { triggerType, triggerConfig } = formDefaults(undefined);
    expect(parseTriggerConfig(triggerType, triggerConfig).success).toBe(true);
  });
});
