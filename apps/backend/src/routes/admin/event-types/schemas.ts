import {
  CAPTURE_LOOKBACK_SECONDS,
  capturedSensorTypes,
  DisplayConfigSchema,
  EventDomainSchema,
  MAX_CAPTURED_SENSORS,
} from '@routly/shared';
import { z } from 'zod';
import { queryBoolean } from '../../../schemas/common.js';
import { triggerConfigSchema, triggerTypeEnum } from './triggerConfig.js';

const severityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

const stateModeEnum = z
  .enum(['STATEFUL', 'POINT'])
  .describe(
    'STATEFUL conditions open/close Activity rows; POINT ones only fire. Null means the default for the trigger type.'
  );

// The shared schema, not a bare record: an unreadable field would be stored
// as sent and then read back as its default, so an operator's colour and
// priority would disappear on the next page load with nothing to say why.
const displayConfigSchema = DisplayConfigSchema.nullable().describe(
  'Display settings: showOnMap, showInUnitList, color token, icon, priority, holdMinutes. Null restores the defaults.'
);

const outputConfigSchema = z.object({
  sensors: capturedSensorTypes
    .optional()
    .describe(
      `Sensor types whose value at the moment of the event is stored with it as \`data.sensorValues\` (up to ${MAX_CAPTURED_SENSORS}): the reading of the unit's first sensor of the type in the last message at or before the event, no older than ${CAPTURE_LOOKBACK_SECONDS / 60} minutes, else null. On/off sensors read 1 or 0; text sensors cannot be captured. Default none.`
    ),
});

export const listQuerySchema = z.object({
  domain: EventDomainSchema.optional().describe('Only event types in this domain.'),
  isActive: queryBoolean('true: only enabled types; false: only disabled ones. Default both.'),
  triggerType: triggerTypeEnum.optional().describe('Only event types with this trigger type.'),
});

export const eventTypeIdParam = z.object({
  id: z.string().uuid().describe('Event type id.'),
});

export const eventTypeSlugParam = z.object({
  slug: z.string().min(1).max(100).describe('Event type slug, for example harsh-turn.'),
});

const slugField = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens');

export const createEventTypeSchema = z.object({
  domain: EventDomainSchema.default('GENERAL').describe(
    'Which section of the product the type belongs to. Default GENERAL.'
  ),
  name: z.string().min(1).max(100).describe('Display name, up to 100 characters.'),
  slug: slugField.describe(
    'Unique identifier: lowercase letters, digits and hyphens. Must not collide with a built-in event type.'
  ),
  // Nullable like the update body and the category schemas: Event setup sends
  // null for an empty field, and the column is nullable anyway.
  description: z
    .string()
    .max(500)
    .optional()
    .nullable()
    .describe('Free text, up to 500 characters; null or absent for none.'),
  triggerType: triggerTypeEnum.describe(
    'How the event is detected; selects the triggerConfig shape.'
  ),
  triggerConfig: triggerConfigSchema.describe('Settings of the trigger, shaped by triggerType.'),
  outputConfig: outputConfigSchema
    .default({})
    .optional()
    .describe('Which sensor readings the raised event carries.'),
  severity: severityEnum.default('LOW').describe('LOW, MEDIUM, HIGH or CRITICAL. Default LOW.'),
  stateMode: stateModeEnum.nullable().optional(),
  displayConfig: displayConfigSchema.optional(),
  // Event setup's Active box. Without it zod stripped the value and the column
  // default switched every new type on (#281).
  isActive: z.boolean().optional().describe('Whether detection starts enabled. Default true.'),
});

// No defaults below: zod 4 fills a default even inside .optional(), so a PATCH
// that left outputConfig out would reset them, and an org admin's
// display-only edit of a system type would be refused for fields it never sent.
export const updateEventTypeSchema = z.object({
  domain: EventDomainSchema.optional().describe('Move to this domain.'),
  name: z.string().min(1).max(100).optional().describe('New display name.'),
  slug: slugField
    .optional()
    .describe('New slug. Refused for system event types and for reserved built-in names.'),
  description: z
    .string()
    .max(500)
    .optional()
    .nullable()
    .describe('New description; null clears it.'),
  triggerType: triggerTypeEnum.optional().describe('New trigger type; send triggerConfig with it.'),
  triggerConfig: triggerConfigSchema.optional().describe('Replacement trigger settings.'),
  outputConfig: outputConfigSchema.optional().describe('Replacement output settings.'),
  severity: severityEnum.optional().describe('New severity: LOW, MEDIUM, HIGH or CRITICAL.'),
  stateMode: stateModeEnum
    .nullable()
    .optional()
    .describe(
      'New state mode; null restores the trigger-type default. Refused for system event types.'
    ),
  displayConfig: displayConfigSchema.optional().describe('Replacement display settings.'),
  isActive: z.boolean().optional().describe('Enable or disable detection of this event type.'),
});
