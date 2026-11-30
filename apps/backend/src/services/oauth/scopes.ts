import { OAUTH_GRANTABLE_SCOPES } from '@routly/shared';

/**
 * The API scopes an OAuth grant carries, and nothing else.
 *
 * A token's scope list also holds protocol scopes (`offline_access`), and the
 * provider would store whatever a future configuration let through. Narrowing
 * here, at the one place a token becomes a principal, means `commands:control`
 * cannot reach a request through OAuth even if it were ever stored on a row.
 */
export function grantedApiScopes(tokenScopes: readonly string[]): string[] {
  const grantable: readonly string[] = OAUTH_GRANTABLE_SCOPES;
  return [...new Set(tokenScopes.filter((scope) => grantable.includes(scope)))];
}
