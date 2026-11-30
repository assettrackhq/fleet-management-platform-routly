import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/**
 * Reusable plan shapes: a template is bulk creation with a memory. Applying
 * it stamps the plans; editing can propagate the shared fields to the plans
 * that still follow it; deleting detaches rather than orphans.
 */

type TemplateListResponse =
  paths['/v1/maintenance/templates']['get']['responses'][200]['content']['application/json'];

export type MaintenanceTemplateView = TemplateListResponse['data'][number];

export type TemplateInput =
  paths['/v1/maintenance/templates']['post']['requestBody']['content']['application/json'];

export type TemplatePatch =
  paths['/v1/maintenance/templates/{id}']['patch']['requestBody']['content']['application/json'];

export type TemplateApplyInput =
  paths['/v1/maintenance/templates/{id}/apply']['post']['requestBody']['content']['application/json'];

export type TemplateApplyResult =
  paths['/v1/maintenance/templates/{id}/apply']['post']['responses'][201]['content']['application/json'];

export async function getMaintenanceTemplates(): Promise<MaintenanceTemplateView[]> {
  const response = await request(sdk.GET('/v1/maintenance/templates'));
  return response.data;
}

export async function createMaintenanceTemplate(
  input: TemplateInput
): Promise<MaintenanceTemplateView> {
  return request(sdk.POST('/v1/maintenance/templates', { body: input }));
}

export async function updateMaintenanceTemplate(
  id: string,
  input: TemplatePatch
): Promise<MaintenanceTemplateView> {
  return request(
    sdk.PATCH('/v1/maintenance/templates/{id}', { params: { path: { id } }, body: input })
  );
}

export async function deleteMaintenanceTemplate(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/maintenance/templates/{id}', { params: { path: { id } } }));
}

export async function applyMaintenanceTemplate(
  id: string,
  input: TemplateApplyInput = {}
): Promise<TemplateApplyResult> {
  return request(
    sdk.POST('/v1/maintenance/templates/{id}/apply', { params: { path: { id } }, body: input })
  );
}
