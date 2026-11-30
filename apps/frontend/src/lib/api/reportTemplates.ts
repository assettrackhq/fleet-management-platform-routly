import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';
import type { ReportTemplate } from './types';

export type TemplateInput =
  paths['/v1/reports/templates']['post']['requestBody']['content']['application/json'];
export function getReportTemplates() {
  return request(sdk.GET('/v1/reports/templates'));
}
export function getReportTemplate(id: string): Promise<ReportTemplate> {
  return request(sdk.GET('/v1/reports/templates/{id}', { params: { path: { id } } }));
}
export function createReportTemplate(body: TemplateInput): Promise<ReportTemplate> {
  return request(sdk.POST('/v1/reports/templates', { body }));
}
export function updateReportTemplate(id: string, body: TemplateInput): Promise<ReportTemplate> {
  return request(sdk.PATCH('/v1/reports/templates/{id}', { params: { path: { id } }, body }));
}
export function duplicateReportTemplate(id: string): Promise<ReportTemplate> {
  return request(sdk.POST('/v1/reports/templates/{id}/duplicate', { params: { path: { id } } }));
}
export function deleteReportTemplate(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/reports/templates/{id}', { params: { path: { id } } }));
}
