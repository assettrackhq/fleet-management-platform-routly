import type { paths } from '@routly/sdk';
import { request, sdk, toApiError } from './client';
import { API_BASE_URL, authFetch } from './transport';

export type BrandingSettings =
  paths['/v1/admin/branding']['get']['responses'][200]['content']['application/json'];

export type UpdateBrandingSettingsInput =
  paths['/v1/admin/branding']['post']['requestBody']['content']['application/json'];

export function getBrandingSettings(): Promise<BrandingSettings> {
  return request(sdk.GET('/v1/admin/branding'));
}

export function updateBrandingSettings(
  data: UpdateBrandingSettingsInput
): Promise<{ settings: BrandingSettings; message: string }> {
  return request(sdk.POST('/v1/admin/branding', { body: data }));
}

export async function uploadLogo(file: File): Promise<{ logoUrl: string; message: string }> {
  const formData = new FormData();
  formData.append('logo', file);

  // Multipart upload: authFetch sets no Content-Type for a FormData body, so
  // the browser sets the boundary itself.
  const response = await authFetch(`${API_BASE_URL}/v1/admin/branding/logo`, {
    method: 'POST',
    body: formData,
  });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw toApiError(data, response);
  }
  return data;
}

export function deleteLogo(): Promise<{ message: string }> {
  return request(sdk.DELETE('/v1/admin/branding/logo'));
}
