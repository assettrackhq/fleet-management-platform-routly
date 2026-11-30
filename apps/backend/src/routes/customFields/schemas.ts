import { CustomFieldDefinitionSchema } from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';

export const entityQuery = z.object({
  entity: z
    .enum(['VEHICLE'])
    .default('VEHICLE')
    .describe(
      'Entity whose custom fields to list or create. Only VEHICLE is supported; defaults to VEHICLE.'
    ),
});
export const idParams = z.object({
  id: z
    .string()
    .uuid()
    .describe('Custom field definition ID (UUID), as returned by listCustomFields.'),
});
const definition = CustomFieldDefinitionSchema.extend({
  id: z.string(),
  organizationId: z.string(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});
export const listResponses = responseSchemas({ 200: z.object({ data: z.array(definition) }) });
export const createResponses = responseSchemas({ 201: definition });
export const updateResponses = responseSchemas({ 200: definition });
