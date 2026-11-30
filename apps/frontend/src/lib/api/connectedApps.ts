import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/**
 * The AI agents and other OAuth apps a person has let act for them.
 *
 * Disconnecting goes through the API rather than Better Auth's own
 * delete-consent, which removes the consent but leaves the app's refresh token
 * working; the API deletes the tokens with it.
 */

export type ConnectedApp =
  paths['/v1/users/me/connected-apps']['get']['responses'][200]['content']['application/json']['data'][number];

export async function getConnectedApps(): Promise<ConnectedApp[]> {
  const res = await request(sdk.GET('/v1/users/me/connected-apps'));
  return res.data;
}

export function revokeConnectedApp(id: string): Promise<void> {
  return requestEmpty(sdk.DELETE('/v1/users/me/connected-apps/{id}', { params: { path: { id } } }));
}
