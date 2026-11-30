import { ReportResponseSchema, ReportTemplateSchema } from '@routly/shared';
import { z } from 'zod';
import { responseSchemas } from '../../lib/openapi/response.js';

export const reportGenerateResponses = responseSchemas({ 200: ReportResponseSchema });

const templateListSchema = z.looseObject({
  organizationTimeZone: z.string(),
  data: z.array(ReportTemplateSchema),
  count: z.number(),
});

export const templateListResponses = responseSchemas({ 200: templateListSchema });

export const templateDetailResponses = responseSchemas({ 200: ReportTemplateSchema });

export const templateCreateResponses = responseSchemas({ 201: ReportTemplateSchema });

export const templateUpdateResponses = responseSchemas({ 200: ReportTemplateSchema });
