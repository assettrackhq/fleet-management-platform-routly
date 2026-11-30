import type { paths } from '@routly/sdk';
import { request, sdk } from './client';

/**
 * Which sign-in methods this deployment offers.
 *
 * Public, and asked before there is a session: the sign-in page has to know
 * whether to draw an SSO button, and a button for an identity provider nobody
 * configured is worse than no button.
 */

export type AuthProviders =
  paths['/v1/auth/providers']['get']['responses'][200]['content']['application/json'];

export function getAuthProviders(): Promise<AuthProviders> {
  return request(sdk.GET('/v1/auth/providers'));
}
