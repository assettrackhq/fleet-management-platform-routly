import { z } from 'zod';
import type { ValidationError } from '../../plugins/errorHandler.js';
import { PASSWORD_KEY } from './secrets.js';

/**
 * A device type's property schema (#109): which properties a device of the
 * type carries. The catalogue stores it as JSON; everything that reads or
 * writes a device's properties goes through here, so the type's schema is
 * the only thing deciding what a device may hold.
 */

const PROPERTY_TYPES = ['string', 'number', 'boolean', 'enum', 'secret'] as const;

const scalar = z.union([z.string(), z.number(), z.boolean()]);

export const propertyDefSchema = z
  .object({
    key: z
      .string()
      .regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/, 'Letters, digits and _, starting with a letter')
      .describe('Property key, unique within the type, e.g. `apn`.'),
    label: z.string().min(1).max(100).describe('What the form calls it.'),
    type: z.enum(PROPERTY_TYPES).describe('string, number, boolean, enum or secret.'),
    required: z.boolean().default(false).describe('Must hold a value once the device is saved.'),
    unit: z.string().max(20).nullish().describe('Shown after a number, e.g. `s`.'),
    help: z.string().max(300).nullish().describe('One line under the field.'),
    options: z.array(z.string().min(1).max(100)).max(100).optional().describe('An enum’s values.'),
    default: scalar
      .nullish()
      .describe('Given to a device when the type is chosen. Never for a secret.'),
  })
  .superRefine((def, ctx) => {
    if (def.type === 'enum' && !def.options?.length) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'An enum needs options' });
    }
    if (def.default === undefined || def.default === null) return;
    const problem =
      def.type === 'secret' ? 'A secret has no default' : checkValue(def, def.default);
    if (problem) ctx.addIssue({ code: 'custom', path: ['default'], message: problem });
  });

export const propertySchemaSchema = z
  .array(propertyDefSchema)
  .max(100)
  .superRefine((defs, ctx) => {
    const seen = new Set<string>();
    defs.forEach((def, index) => {
      if (seen.has(def.key)) {
        ctx.addIssue({ code: 'custom', path: [index, 'key'], message: `Duplicate key ${def.key}` });
      }
      seen.add(def.key);
    });
  });

export type PropertyDef = z.infer<typeof propertyDefSchema>;

/** A stored schema, read leniently: a row that no longer parses has no properties. */
export function parsePropertySchema(stored: unknown): PropertyDef[] {
  const parsed = propertySchemaSchema.safeParse(stored);
  return parsed.success ? parsed.data : [];
}

/** Why a value does not fit its definition, or null when it does. */
function checkValue(def: Pick<PropertyDef, 'type' | 'options'>, value: unknown): string | null {
  switch (def.type) {
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? null : 'Must be a number';
    case 'boolean':
      return typeof value === 'boolean' ? null : 'Must be true or false';
    case 'enum':
      return typeof value === 'string' && def.options?.includes(value)
        ? null
        : `Must be one of ${def.options?.join(', ')}`;
    default:
      return typeof value === 'string' && value.length <= 500 ? null : 'Must be text up to 500';
  }
}

/** What a device gets when its type is chosen: the defaults, nothing else. */
export function defaultProperties(defs: PropertyDef[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const def of defs) {
    if (def.type !== 'secret' && def.default !== undefined && def.default !== null) {
      out[def.key] = def.default;
    }
  }
  return out;
}

/**
 * Merges the sent properties over the current ones and checks the result
 * against the schema: unknown keys, wrong types, a secret sent as a plain
 * property, and a required property left empty are all refused. Null clears.
 */
export function mergeProperties(
  defs: PropertyDef[],
  current: Record<string, unknown>,
  sent: Record<string, unknown>
): { properties: Record<string, unknown>; errors: ValidationError[] } {
  const byKey = new Map(defs.map((def) => [def.key, def]));
  const errors: ValidationError[] = [];
  const properties: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(current)) {
    if (byKey.get(key) && byKey.get(key)?.type !== 'secret') properties[key] = value;
  }

  for (const [key, value] of Object.entries(sent)) {
    const def = byKey.get(key);
    const field = `properties.${key}`;
    if (!def) errors.push({ field, message: 'Not a property of this device type' });
    else if (def.type === 'secret') errors.push({ field, message: 'Send a secret in `secrets`' });
    else if (value === null || value === '') delete properties[key];
    else {
      const problem = checkValue(def, value);
      if (problem) errors.push({ field, message: problem });
      else properties[key] = value;
    }
  }

  for (const def of defs) {
    if (def.required && def.type !== 'secret' && properties[def.key] === undefined) {
      errors.push({ field: `properties.${def.key}`, message: 'Required' });
    }
  }
  return { properties, errors };
}

/** Secrets a request may set: the type's secret properties and the password. */
export function checkSecretKeys(defs: PropertyDef[], keys: string[]): ValidationError[] {
  const allowed = new Set(defs.filter((def) => def.type === 'secret').map((def) => def.key));
  allowed.add(PASSWORD_KEY);
  return keys
    .filter((key) => !allowed.has(key))
    .map((key) => ({ field: `secrets.${key}`, message: 'Not a secret of this device type' }));
}
