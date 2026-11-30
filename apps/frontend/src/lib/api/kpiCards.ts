import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/** The card as stored: identity and ownership here, the builder's shape inside. */
export type KpiCardRecord =
  paths['/v1/kpi-cards']['post']['responses'][201]['content']['application/json'];

export type KpiBoard =
  paths['/v1/kpi-cards']['get']['responses'][200]['content']['application/json'];

export type KpiCardInput =
  paths['/v1/kpi-cards']['post']['requestBody']['content']['application/json'];

export async function getKpiBoard(): Promise<KpiBoard> {
  return request(sdk.GET('/v1/kpi-cards'));
}

export async function createKpiCard(data: KpiCardInput): Promise<KpiCardRecord> {
  return request(sdk.POST('/v1/kpi-cards', { body: data }));
}

export async function updateKpiCard(
  id: string,
  data: Partial<KpiCardInput>
): Promise<KpiCardRecord> {
  return request(sdk.PATCH('/v1/kpi-cards/{id}', { params: { path: { id } }, body: data }));
}

export async function deleteKpiCard(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/kpi-cards/{id}', { params: { path: { id } } }));
}

/** The personal half: where this user has dragged the shared cards. */
export async function saveKpiLayout(layout: Record<string, unknown> | null): Promise<void> {
  return requestEmpty(sdk.PUT('/v1/kpi-cards/layout', { body: { layout } }));
}
