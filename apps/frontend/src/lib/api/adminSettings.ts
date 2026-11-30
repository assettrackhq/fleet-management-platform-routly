import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

export type StatusSettingsResponse =
  paths['/v1/admin/settings/status']['get']['responses'][200]['content']['application/json'];

export type UpdateStatusSettingsResponse =
  paths['/v1/admin/settings/status']['post']['responses'][200]['content']['application/json'];

export type UpdateStatusSettingsInput =
  paths['/v1/admin/settings/status']['post']['requestBody']['content']['application/json'];

export type FuelSettingsResponse =
  paths['/v1/admin/settings/fuel']['get']['responses'][200]['content']['application/json'];

export type UpdateFuelSettingsResponse =
  paths['/v1/admin/settings/fuel']['post']['responses'][200]['content']['application/json'];

export type UpdateFuelSettingsInput =
  paths['/v1/admin/settings/fuel']['post']['requestBody']['content']['application/json'];

export function getStatusSettings(): Promise<StatusSettingsResponse> {
  return request(sdk.GET('/v1/admin/settings/status'));
}

export function updateStatusSettings(
  data: UpdateStatusSettingsInput
): Promise<UpdateStatusSettingsResponse> {
  return request(sdk.POST('/v1/admin/settings/status', { body: data }));
}

export function getFuelSettings(): Promise<FuelSettingsResponse> {
  return request(sdk.GET('/v1/admin/settings/fuel'));
}

export function updateFuelSettings(
  data: UpdateFuelSettingsInput
): Promise<UpdateFuelSettingsResponse> {
  return request(sdk.POST('/v1/admin/settings/fuel', { body: data }));
}

// Kept hand-written: the UI reads and writes toggles by dynamic key, which the
// contract's fixed key list would reject.
export type ModuleToggles = Partial<Record<string, boolean>>;

export type ModuleSettings =
  paths['/v1/admin/settings/modules']['get']['responses'][200]['content']['application/json'];

export function getModuleToggles(): Promise<ModuleSettings> {
  return request(sdk.GET('/v1/admin/settings/modules'));
}

export function setModuleToggles(enabled: ModuleToggles): Promise<ModuleSettings> {
  return request(sdk.POST('/v1/admin/settings/modules', { body: enabled }));
}
