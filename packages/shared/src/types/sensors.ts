import { z } from 'zod';
import { SENSOR_TYPE_KEYS } from './sensorTypes.js';

/**
 * A unit's sensor (#110), as the API accepts it.
 *
 * The generic fields are the ones every type has;
 * `config` holds how a reading is taken from the message, and keeps the names
 * the old per-vehicle mapping used (`unit: 'mv'`, `type: 'percent'`,
 * `invalidAtOrAbove`…) so a mapping turns into sensors and back without a
 * single value moving.
 */

/** What an expression may write after `$`. A sensor's name is how it is read. */
export const SENSOR_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

/** One row of a calculation table: what the device sends → what it means. */
export const CalculationPointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export type CalculationPoint = z.infer<typeof CalculationPointSchema>;

const source = z.string().min(1).max(128);

/**
 * How the reading is taken. Every key is optional; which ones matter depends
 * on the type:
 *
 * - `fallbacks` — further parameters to try, in order, when the first is absent
 * - speed `unit: 'kmh' | 'ms'`, mileage `unit: 'km' | 'm'` and `offset`,
 *   voltages `unit: 'v' | 'mv'` — the unit the device sends in
 * - fuel `type: 'liters' | 'percent' | 'raw'`, `tankVolume`, `invalidAtOrAbove`
 * - ignition and other on/off sensors: `bit`, `invert`, and ignition's single
 *   `fallback`
 * - sensors read by name: `mode` (measurement, digital, state, or virtual when
 *   the parameter is a formula), `scale`, `offset`, `states`
 */
export const SensorSettingsSchema = z.looseObject({
  mode: z.enum(['measurement', 'digital', 'state', 'virtual']).optional(),
  fallbacks: z.array(source).max(8).optional(),
  unit: z.string().max(16).optional(),
  offset: z.number().finite().optional(),
  scale: z.number().finite().optional(),
  type: z.enum(['liters', 'percent', 'raw']).optional(),
  tankVolume: z.number().finite().positive().optional(),
  invalidAtOrAbove: z.number().finite().optional(),
  bit: z.number().int().min(0).max(63).optional(),
  invert: z.boolean().optional(),
  fallback: z
    .object({
      source,
      bit: z.number().int().min(0).max(63).optional(),
      invert: z.boolean().optional(),
    })
    .optional(),
  states: z.record(z.string(), z.string().min(1).max(64)).optional(),
});

export type SensorSettings = z.infer<typeof SensorSettingsSchema>;

const nullableNumber = z.number().finite().nullable().optional();

const sensorFields = {
  name: z.string().regex(SENSOR_NAME_PATTERN, 'Letters, digits and _; not starting with a digit'),
  /** A message parameter (`can.fuel.level`), or a formula when `config.mode` is virtual. */
  parameter: z.string().min(1).max(512),
  /** Shown beside the value; never used in arithmetic. */
  unit: z.string().max(16).nullable().optional(),
  calculationTable: z.array(CalculationPointSchema).max(256).optional(),
  /** Readings below / above these are not readings: the sensor reads nothing. */
  lowerBound: nullableNumber,
  upperBound: nullableNumber,
  /** The value after conversion is ignored outside this range. */
  minValue: nullableNumber,
  maxValue: nullableNumber,
  /** Readings averaged over this many messages. Stored for reports; ingest reads raw. */
  smoothing: z.number().int().min(0).max(100).optional(),
  showInTooltip: z.boolean().optional(),
  showInTable: z.boolean().optional(),
  description: z.string().max(500).nullable().optional(),
  config: SensorSettingsSchema.optional(),
};

export const CreateSensorSchema = z.object({
  type: z.enum(SENSOR_TYPE_KEYS),
  ...sensorFields,
  /** Another sensor of this unit that must read on for this one to read at all. */
  validatorId: z.string().min(1).nullable().optional(),
});

export type CreateSensorInput = z.infer<typeof CreateSensorSchema>;

/** The type is fixed once a sensor exists: everything that asks for it asks by type. */
export const UpdateSensorSchema = CreateSensorSchema.omit({ type: true }).partial();

export type UpdateSensorInput = z.infer<typeof UpdateSensorSchema>;

/**
 * One sensor of a device type's template. The validator is named rather than
 * pointed at, since the sensor it names does not exist until the template is
 * applied to a unit.
 */
export const SensorTemplateEntrySchema = z.object({
  type: z.enum(SENSOR_TYPE_KEYS),
  ...sensorFields,
  validator: z.string().regex(SENSOR_NAME_PATTERN).nullable().optional(),
});

export type SensorTemplateEntry = z.infer<typeof SensorTemplateEntrySchema>;

export const SensorTemplateSchema = z
  .array(SensorTemplateEntrySchema)
  .max(64)
  .refine((entries) => new Set(entries.map((e) => e.name)).size === entries.length, {
    message: 'Sensor names in a template must be unique',
  });
