import { z } from 'zod';
import { isoDateTime, listResponse, responseSchemas } from '../../lib/openapi/response.js';
import { commandBody } from './commands.schemas.js';

/** Request shapes and the response projection for saved command templates. */

export const templateParams = z.object({
  id: z.string().uuid().describe('Template id'),
});

export const templateBody = commandBody.extend({
  name: z.string().trim().min(1).max(80).describe('What the operator sees on the button.'),
});

const templateSchema = z.object({
  id: z.string(),
  name: z.string(),
  trackerType: z
    .string()
    .nullable()
    .describe('The tracker family it was saved from; null applies to any.'),
  type: commandBody.shape.type,
  payload: z.record(z.string(), z.unknown()).nullable(),
  ttlSeconds: z.number().int().nullable(),
  createdAt: isoDateTime(),
});

export const listTemplatesResponses = responseSchemas({ 200: listResponse(templateSchema) });
export const createTemplateResponses = responseSchemas({ 201: templateSchema });

export function presentTemplate(template: {
  id: string;
  name: string;
  trackerType: string | null;
  type: string;
  payload: unknown;
  ttlSeconds: number | null;
  createdAt: Date;
}) {
  return {
    id: template.id,
    name: template.name,
    trackerType: template.trackerType,
    type: template.type,
    payload: template.payload ?? {},
    ttlSeconds: template.ttlSeconds,
    createdAt: template.createdAt,
  };
}
