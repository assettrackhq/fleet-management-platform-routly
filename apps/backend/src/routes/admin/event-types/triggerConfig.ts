import type { Prisma } from '@prisma/client';
import {
  parseTriggerConfig,
  TRIGGER_CONFIG_SCHEMAS as S,
  type TriggerType,
  TriggerTypes,
} from '@routly/shared';
import { z } from 'zod';
import { validationError } from '../../../utils/httpErrors.js';

export const triggerTypeEnum = z.enum(TriggerTypes);

/**
 * Every trigger type's shape, from `@routly/shared`, so the contract documents
 * each one. The union only says "one of these"; `storedTriggerConfig` decides
 * whether it is the one its trigger type reads.
 *
 * Order matters: a union keeps the first member that matches and drops the
 * keys that member does not know. Each member here requires a key no earlier
 * one accepts in its place (threshold's operator and value before range's
 * bare field, sensor value's operator before sensor leap), so a config valid
 * for its own type always matches its own member.
 */
export const triggerConfigSchema = z.union([
  S.THRESHOLD,
  S.RANGE,
  S.DURATION,
  S.GEOFENCE,
  S.SENSOR_VALUE,
  S.SENSOR_LEAP,
  S.DIGITAL_INPUT,
  S.EXPRESSION,
]);

/**
 * The config as it is stored: checked against the shape of `triggerType`
 * itself, defaults filled in, keys of other shapes dropped. A config the
 * evaluator cannot read is refused here rather than saved to never fire.
 */
export function storedTriggerConfig(triggerType: TriggerType, config: unknown) {
  const parsed = parseTriggerConfig(triggerType, config);
  if (!parsed.success) {
    validationError(
      `triggerConfig does not fit the ${triggerType} trigger`,
      parsed.error.issues.map((issue) => ({
        field: ['triggerConfig', ...issue.path.map(String)].join('.'),
        message: issue.message,
        code: issue.code,
      }))
    );
  }
  return parsed.data as Prisma.InputJsonValue;
}
