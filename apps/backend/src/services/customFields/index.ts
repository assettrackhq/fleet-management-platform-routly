import type { Prisma } from '@prisma/client';
import { buildCustomFieldsSchema, type CustomFieldValues } from '@routly/shared';
import { validationError } from '../../utils/httpErrors.js';

/** Serialize definition changes with vehicle writes for this tenant. */
export async function lockCustomFields(tx: Prisma.TransactionClient, organizationId: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${organizationId}, 217))::text`;
}

/**
 * Enforced by user-facing vehicle POST and updates that send customFields.
 * Provisioning intentionally stores the database default {}: required fields
 * may stay empty until the user edits this section.
 */
export async function validateCustomFields(
  tx: Prisma.TransactionClient,
  organizationId: string,
  values: CustomFieldValues
) {
  const definitions = await tx.customFieldDefinition.findMany({
    where: { organizationId, entity: 'VEHICLE' },
  });
  const result = buildCustomFieldsSchema(
    definitions.map((def) => ({
      ...def,
      options: Array.isArray(def.options)
        ? def.options.filter((v): v is string => typeof v === 'string')
        : null,
    }))
  ).safeParse(values);
  if (!result.success) {
    validationError(
      'Invalid vehicle custom fields',
      result.error.issues.map((issue) => ({
        field: `customFields.${issue.path.join('.')}`,
        message: issue.message,
      }))
    );
  }
  return result.data;
}
