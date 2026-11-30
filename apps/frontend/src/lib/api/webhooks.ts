import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';
import type { CursorResponse } from './types';

/**
 * Outbound webhook subscriptions API client.
 *
 * All endpoints are MANAGER-scoped + org-isolated on the backend. The signing
 * secret is masked in normal responses (`secretMasked`); the full `secret` is
 * returned ONCE on create and on update with `{ rotateSecret: true }`.
 */

export type WebhookDeliveryStatus = 'PENDING' | 'DELIVERED' | 'FAILED' | 'DEADLETTER';

export type WebhookSubscriptionView =
  paths['/v1/admin/webhooks/{id}']['get']['responses'][200]['content']['application/json'];

export type CreateWebhookInput =
  paths['/v1/admin/webhooks']['post']['requestBody']['content']['application/json'];

export type UpdateWebhookInput =
  paths['/v1/admin/webhooks/{id}']['patch']['requestBody']['content']['application/json'];

type SdkWebhookDelivery =
  paths['/v1/admin/webhooks/{id}/deliveries']['get']['responses'][200]['content']['application/json']['data'][number];

// The contract types delivery status as a bare string; the backend only ever
// sends the four union members, and the delivery badge props demand them.
// (An intersection, not Omit: Omit over the SDK's index signature degrades
// every other field to unknown.)
export type WebhookDelivery = SdkWebhookDelivery & {
  status: WebhookDeliveryStatus;
};

type SdkWebhookTestResult =
  paths['/v1/admin/webhooks/{id}/test']['post']['responses'][200]['content']['application/json'];

export type WebhookTestResult = SdkWebhookTestResult & {
  status: WebhookDeliveryStatus;
};

export async function getWebhooks(): Promise<WebhookSubscriptionView[]> {
  const res = await request(sdk.GET('/v1/admin/webhooks'));
  return res.data;
}

export function createWebhook(data: CreateWebhookInput): Promise<WebhookSubscriptionView> {
  return request(sdk.POST('/v1/admin/webhooks', { body: data }));
}

export function updateWebhook(
  id: string,
  data: UpdateWebhookInput
): Promise<WebhookSubscriptionView> {
  return request(sdk.PATCH('/v1/admin/webhooks/{id}', { params: { path: { id } }, body: data }));
}

export function deleteWebhook(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/admin/webhooks/{id}', { params: { path: { id } } }));
}

/** One keyset page of the delivery log, newest first; `cursor` is the previous page's `nextCursor`. */
export async function getWebhookDeliveries(
  id: string,
  cursor?: string
): Promise<CursorResponse<WebhookDelivery>> {
  const res = await request(
    sdk.GET('/v1/admin/webhooks/{id}/deliveries', {
      params: { path: { id }, query: { cursor } },
    })
  );
  return res as CursorResponse<WebhookDelivery>;
}

export async function testWebhook(id: string): Promise<WebhookTestResult> {
  const res = await request(sdk.POST('/v1/admin/webhooks/{id}/test', { params: { path: { id } } }));
  return res as WebhookTestResult;
}
