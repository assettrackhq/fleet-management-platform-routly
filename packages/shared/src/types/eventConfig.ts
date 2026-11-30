import { z } from 'zod';
import { patchOf } from './patch.js';
import { capturedSensorTypes } from './sensorCapture.js';

// Trigger Types (matching Prisma enum)

export const TriggerTypes = [
  'THRESHOLD',
  'RANGE',
  'DURATION',
  'GEOFENCE',
  'SENSOR_VALUE',
  'SENSOR_LEAP',
  'DIGITAL_INPUT',
  'EXPRESSION',
] as const;

const TriggerTypeSchema = z.enum(TriggerTypes);
export type TriggerType = z.infer<typeof TriggerTypeSchema>;

// ============================================
// State mode: does a condition stay on, or just happen
// ============================================

export const StateModes = ['STATEFUL', 'POINT'] as const;

const StateModeSchema = z.enum(StateModes);
export type StateMode = z.infer<typeof StateModeSchema>;

/**
 * Which trigger types hold a state. Everything but SENSOR_LEAP: a leap is an
 * edge by nature — the value jumped — so there is nothing to stay inside of.
 */
export const DEFAULT_STATE_MODE: Record<TriggerType, StateMode> = {
  THRESHOLD: 'STATEFUL',
  RANGE: 'STATEFUL',
  DURATION: 'STATEFUL',
  GEOFENCE: 'STATEFUL',
  SENSOR_VALUE: 'STATEFUL',
  SENSOR_LEAP: 'POINT',
  DIGITAL_INPUT: 'STATEFUL',
  EXPRESSION: 'STATEFUL',
};

/** Null stored means the default for the trigger type. */
export function resolveStateMode(
  triggerType: TriggerType,
  stored: StateMode | string | null | undefined
): StateMode {
  if (stored === 'STATEFUL' || stored === 'POINT') return stored;
  return DEFAULT_STATE_MODE[triggerType];
}

// ============================================
// Display config: whether and how a state shows
// ============================================

/**
 * An HTML `<select>` cannot hold null, so the Display tab's "Automatic"
 * option sends an empty string. That is the same statement as "not chosen".
 */
const emptyToNull = (value: unknown) => (value === '' ? null : value);

export const DisplayConfigSchema = z.object({
  showOnMap: z.boolean().default(true),
  showInUnitList: z.boolean().default(true),
  color: z.preprocess(
    emptyToNull,
    z
      .string()
      .regex(/^[a-z][a-z0-9-]*$/)
      .nullable()
      .optional()
  ),
  icon: z.preprocess(emptyToNull, z.string().min(1).max(64).nullable().optional()),
  priority: z.number().int().min(0).max(100).default(0),
  holdMinutes: z.number().int().min(0).max(1440).default(0),
});

export type DisplayConfig = z.infer<typeof DisplayConfigSchema>;

/**
 * The same shape read field by field, so one unreadable value falls back on
 * its own. An all-or-nothing parse meant a single bad field — a priority
 * stored as a string, say — silently dropped the operator's colour, icon and
 * visibility flags with it.
 */
const LenientDisplayConfigSchema = z.object({
  showOnMap: DisplayConfigSchema.shape.showOnMap.catch(true),
  showInUnitList: DisplayConfigSchema.shape.showInUnitList.catch(true),
  color: DisplayConfigSchema.shape.color.catch(null),
  icon: DisplayConfigSchema.shape.icon.catch(null),
  priority: DisplayConfigSchema.shape.priority.catch(0),
  holdMinutes: DisplayConfigSchema.shape.holdMinutes.catch(0),
});

/** A stored DisplayConfig with every default filled in. */
export function parseDisplayConfig(value: unknown): DisplayConfig {
  const parsed = LenientDisplayConfigSchema.safeParse(
    value !== null && typeof value === 'object' ? value : {}
  );
  if (parsed.success) return parsed.data;
  return DisplayConfigSchema.parse({});
}

/**
 * The built-in states every fleet speaks: the four derived statuses plus
 * being inside a geofence. Seeded globally (slugs are unique across the
 * platform) with editable display settings but a locked trigger — this is
 * how the old fixed statuses become just events. Reserved against custom
 * types by the unique constraint and an explicit check on write.
 */
export const SYSTEM_STATE_SLUGS = ['moving', 'idling', 'parked', 'offline', 'in-geofence'] as const;

export type SystemStateSlug = (typeof SYSTEM_STATE_SLUGS)[number];

// ============================================
// Severity
// ============================================

export const Severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

const SeveritySchema = z.enum(Severities);
export type Severity = z.infer<typeof SeveritySchema>;

// ============================================
// Output Config
// ============================================

// The shape the API stores (apps/backend/src/routes/admin/event-types.schemas.ts).
// Every event carries its position, and its calculator's figures in `data`;
// the only output choice is which sensors to read at the event's moment (#274).
const OutputConfigSchema = z.object({
  /** Sensor types whose value at the event's moment is stored with it (#267). */
  sensors: capturedSensorTypes.optional(),
});

// ============================================
// Event Domain
// ============================================

/** Which section of the product an event type belongs to; a fixed list. */
export const EVENT_DOMAINS = [
  'GENERAL',
  'TRIPS',
  'FUEL',
  'ECO_DRIVING',
  'MAINTENANCE',
  'GEOFENCES',
] as const;

export const EventDomainSchema = z.enum(EVENT_DOMAINS);
export type EventDomain = z.infer<typeof EventDomainSchema>;

// ============================================
// Event Type Config Response
// ============================================

export const EventTypeConfigResponseSchema = z.object({
  id: z.string().uuid(),
  /** Null for a system type; a custom type belongs to one organisation. */
  organizationId: z.string().nullable().optional(),
  domain: EventDomainSchema.default('GENERAL'),
  name: z.string().min(1).max(100),
  slug: z.string().min(1),
  description: z.string().nullable().optional(),
  triggerType: TriggerTypeSchema,
  triggerConfig: z.record(z.string(), z.unknown()), // JSON object
  outputConfig: OutputConfigSchema.optional(),
  stateMode: StateModeSchema.nullable().optional(),
  displayConfig: z.record(z.string(), z.unknown()).nullable().optional(),
  severity: SeveritySchema.default('LOW'),
  isSystem: z.boolean().default(false),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

// ============================================
// Create/Update Schemas
// ============================================

const CreateEventTypeConfigSchema = z.object({
  domain: EventDomainSchema.default('GENERAL'),
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(50),
  description: z.string().nullable().optional(),
  triggerType: TriggerTypeSchema,
  triggerConfig: z.record(z.string(), z.unknown()),
  outputConfig: OutputConfigSchema.optional(),
  stateMode: StateModeSchema.nullable().optional(),
  displayConfig: z.record(z.string(), z.unknown()).nullable().optional(),
  severity: SeveritySchema.default('LOW'),
});

export type CreateEventTypeConfig = z.infer<typeof CreateEventTypeConfigSchema>;

const UpdateEventTypeConfigSchema = patchOf(CreateEventTypeConfigSchema);
export type UpdateEventTypeConfig = z.infer<typeof UpdateEventTypeConfigSchema>;
