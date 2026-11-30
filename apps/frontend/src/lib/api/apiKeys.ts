import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/**
 * API keys: the credentials the things that are not people carry.
 *
 * The secret arrives exactly once, on create, and is not recoverable
 * afterwards — the backend stores a digest and the first eleven characters.
 * Everything else in this module works from `prefix`, which is what a list can
 * safely show.
 *
 * Every endpoint is ADMIN-scoped, organisation-isolated, and refuses a caller
 * who is themselves authenticated with an API key.
 */

export type ApiKeyRole = 'USER' | 'MANAGER' | 'ADMIN';

export type ApiKeyView =
  paths['/v1/admin/api-keys']['get']['responses'][200]['content']['application/json']['data'][number];

/** expiresAt is an ISO timestamp; absent means it does not expire on its own. */
export type CreateApiKeyInput =
  paths['/v1/admin/api-keys']['post']['requestBody']['content']['application/json'];

/** The create response, which is the only time the secret exists here. */
export type CreatedApiKey =
  paths['/v1/admin/api-keys']['post']['responses'][201]['content']['application/json'];

export async function getApiKeys(): Promise<ApiKeyView[]> {
  const res = await request(sdk.GET('/v1/admin/api-keys'));
  return res.data;
}

export function createApiKey(input: CreateApiKeyInput): Promise<CreatedApiKey> {
  return request(sdk.POST('/v1/admin/api-keys', { body: input }));
}

export function revokeApiKey(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/admin/api-keys/{id}', { params: { path: { id } } }));
}
