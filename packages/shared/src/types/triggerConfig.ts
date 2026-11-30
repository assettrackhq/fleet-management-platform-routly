import { z } from 'zod';
import type { TriggerType } from './eventConfig.js';

/**
 * The settings of an event type's trigger, one shape per trigger type.
 *
 * This is the only description of them: the API validates a write against it,
 * the ingest evaluator reads it, Event setup edits it and the demo serves it.
 * It must stay the only one: if the API stored `{ field, operator: 'gt' }`
 * while the evaluator read `{ parameter, operator: '>' }`, a threshold saved in
 * Event setup would look configured and never fire.
 */

export const ComparisonOperators = ['gt', 'gte', 'lt', 'lte', 'eq', 'ne'] as const;
export type ComparisonOperator = (typeof ComparisonOperators)[number];

const comparisonOperator = z
  .enum(ComparisonOperators)
  .describe('Comparison: gt, gte, lt, lte, eq or ne.');

export function compareValues(value: number, operator: ComparisonOperator, target: number) {
  switch (operator) {
    case 'gt':
      return value > target;
    case 'gte':
      return value >= target;
    case 'lt':
      return value < target;
    case 'lte':
      return value <= target;
    case 'eq':
      return value === target;
    case 'ne':
      return value !== target;
    default:
      return false;
  }
}

const field = (what: string) =>
  z
    .string()
    .min(1)
    .describe(
      `${what}: a built-in field such as speed, fuelLevel or ignition, or a raw telemetry parameter.`
    );

/** A field compared against a number; on/off fields read 1 or 0. */
const conditionSchema = z.object({
  field: field('Telemetry field to compare'),
  operator: comparisonOperator,
  value: z.number().describe('Value the field is compared against.'),
});

export const ThresholdTriggerConfigSchema = conditionSchema.extend({
  unit: z.string().optional().describe('Unit of the value, for display.'),
});

export const RangeTriggerConfigSchema = z.object({
  field: field('Telemetry field to test against the range'),
  min: z.number().optional().describe('Lower bound of the range, inclusive; open when omitted.'),
  max: z.number().optional().describe('Upper bound of the range, inclusive; open when omitted.'),
  inRange: z
    .boolean()
    .default(true)
    .describe('True fires while the field is inside the range, false while outside. Default true.'),
  unit: z.string().optional().describe('Unit of the bounds, for display.'),
});

export const DurationTriggerConfigSchema = z.object({
  condition: conditionSchema.describe('Condition that must hold continuously.'),
  minDuration: z
    .number()
    .int()
    .min(0)
    .describe('Seconds the condition must hold before firing; 0 fires immediately.'),
  maxDuration: z
    .number()
    .int()
    .positive()
    .optional()
    .describe('Seconds after which the event is no longer raised; unlimited when omitted.'),
});

export const GeofenceTriggerConfigSchema = z.object({
  geofenceId: z.string().min(1).describe('Id of the geofence to watch.'),
  mode: z.enum(['inside', 'outside']).describe('Fire on entering (inside) or leaving (outside).'),
  minDwell: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe('Seconds the vehicle must stay on that side before firing.'),
});

export const SensorValueTriggerConfigSchema = z.object({
  sensor: field('Telemetry field the reading comes from'),
  operator: comparisonOperator,
  value: z.number().describe('Value the reading is compared against.'),
});

export const SensorLeapTriggerConfigSchema = z.object({
  sensor: field('Telemetry field the readings come from'),
  direction: z
    .enum(['increase', 'decrease', 'both'])
    .default('both')
    .describe('Which jump direction fires. Default both.'),
  minChange: z.number().positive().describe('Smallest change between two messages that counts.'),
  maxInterval: z
    .number()
    .int()
    .positive()
    .optional()
    .describe('Seconds within which the change must happen; unlimited when omitted.'),
});

export const DigitalInputTriggerConfigSchema = z.object({
  inputNumber: z
    .number()
    .int()
    .min(0)
    .max(31)
    .describe('Bit of the `din` digital input bitmask, 0 to 31.'),
  triggerOn: z
    .enum(['on', 'off', 'change'])
    .default('on')
    .describe('Fire while the input is on, while it is off, or when it changes. Default on.'),
});

export const ExpressionTriggerConfigSchema = z.object({
  expression: z.string().min(1).describe('Boolean expression over telemetry fields.'),
  variables: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      'Map of the names the expression uses to the telemetry fields they read. When given, a name outside it reads nothing; when omitted, every name reads the field of that name.'
    ),
});

export const TRIGGER_CONFIG_SCHEMAS = {
  THRESHOLD: ThresholdTriggerConfigSchema,
  RANGE: RangeTriggerConfigSchema,
  DURATION: DurationTriggerConfigSchema,
  GEOFENCE: GeofenceTriggerConfigSchema,
  SENSOR_VALUE: SensorValueTriggerConfigSchema,
  SENSOR_LEAP: SensorLeapTriggerConfigSchema,
  DIGITAL_INPUT: DigitalInputTriggerConfigSchema,
  EXPRESSION: ExpressionTriggerConfigSchema,
} as const satisfies Record<TriggerType, z.ZodType>;

export type ThresholdTriggerConfig = z.infer<typeof ThresholdTriggerConfigSchema>;
export type RangeTriggerConfig = z.infer<typeof RangeTriggerConfigSchema>;
export type DurationTriggerConfig = z.infer<typeof DurationTriggerConfigSchema>;
export type DurationCondition = DurationTriggerConfig['condition'];
export type GeofenceTriggerConfig = z.infer<typeof GeofenceTriggerConfigSchema>;
export type SensorValueTriggerConfig = z.infer<typeof SensorValueTriggerConfigSchema>;
export type SensorLeapTriggerConfig = z.infer<typeof SensorLeapTriggerConfigSchema>;
export type DigitalInputTriggerConfig = z.infer<typeof DigitalInputTriggerConfigSchema>;
export type ExpressionTriggerConfig = z.infer<typeof ExpressionTriggerConfigSchema>;

/**
 * A trigger config checked against its own trigger type's shape, with
 * defaults filled in and unknown keys dropped. A config valid for another
 * type, which the API's union of shapes lets through, is refused here.
 */
export function parseTriggerConfig(triggerType: TriggerType, config: unknown) {
  return TRIGGER_CONFIG_SCHEMAS[triggerType].safeParse(config);
}
